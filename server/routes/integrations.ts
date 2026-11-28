import { Router } from 'express';
import {
  getGeminiSecret,
  getMsg91Config,
  getRazorpayConfig,
  getServiceHealth,
  getWhatsAppConfig,
  type ServiceId,
  setServiceHealth,
  updateMsg91Config,
  updateRazorpayConfig,
  updateWhatsAppConfig,
} from '../config/secrets.ts';
import { getFirebaseConnectionSummary } from '../lib/firebaseAdmin.ts';
import { logEvent } from '../lib/logger.ts';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.ts';
import {
  claimSuperAdminBootstrap,
  getBootstrapState,
  markBootstrapCompletedFromClient,
} from '../services/bootstrapService.ts';
import {
  dispatchAdminInvite,
  getEmailProviderConfig,
  registerUsernameMapping,
  requestLoginOtp,
  resolveLoginIdentifier,
  verifyLoginOtp,
  verifyOtpSessionToken,
} from '../services/adminAuthService.ts';
import {
  GEMINI_MODEL,
  getAiUsageSummary,
  runSocietyAiAssist,
  testGeminiConnection,
} from '../services/geminiService.ts';
import {
  getMsg91Logs,
  recordMsg91DeliveryWebhook,
  sendMsg91Sms,
  testMsg91Connection,
} from '../services/msg91Service.ts';
import {
  dispatchNotification,
  getInAppNotifications,
  getNotificationLogs,
  getSocietyNotificationPreferences,
  updateSocietyNotificationPreferences,
} from '../services/notificationEngine.ts';
import {
  calculateSaasSubscriptionQuote,
  createRazorpayOrder,
  getPaymentAuditLogs,
  getSaasSubscriptionPlans,
  getSocietyMerchantAccount,
  initiateRazorpayRefund,
  processRazorpayWebhookEvent,
  setSocietyMerchantAccount,
  testRazorpayConnection,
  updateSaasSubscriptionPlan,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpayService.ts';
import {
  getStorageAuditLogs,
  recordStorageAccessAudit,
  validateStorageUpload,
} from '../services/storageService.ts';
import {
  getWhatsAppLogs,
  getWhatsAppTemplates,
  processWhatsAppWebhookPayload,
  sendWhatsAppTemplateMessage,
  setWhatsAppOptOut,
  testWhatsAppConnection,
  verifyWhatsAppWebhookChallenge,
  verifyWhatsAppWebhookSignature,
} from '../services/whatsappService.ts';

export function buildApiRouter(): Router {
  const router = Router();

  // =========================================================================
  // 1. CLOUD RUN HEALTH CHECK (Public)
  // =========================================================================
  router.get('/health', (_req, res) => {
    const fb = getFirebaseConnectionSummary();
    res.json({
      status: 'ok',
      service: 'housingpilot-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: process.env.K_SERVICE ? 'google-cloud-run' : process.env.NODE_ENV || 'development',
      firebaseProjectConfigured: fb.configured,
      geminiKeyPresent: getGeminiSecret().configured,
    });
  });

  // =========================================================================
  // 2. ONE-TIME PLATFORM SUPER ADMIN BOOTSTRAP
  // =========================================================================
  router.get('/bootstrap/status', (_req, res) => {
    res.json(getBootstrapState());
  });

  router.post('/bootstrap/claim', requireAuth, (req, res) => {
    const user = req.authUser!;
    const result = claimSuperAdminBootstrap({
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      bootstrapSecret: typeof req.body?.bootstrapSecret === 'string' ? req.body.bootstrapSecret : undefined,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, bootstrap: result.state, role: 'PLATFORM_SUPER_ADMIN' });
  });

  router.post('/bootstrap/sync', requireAuth, (req, res) => {
    const user = req.authUser!;
    if (!user.isSuperAdmin) {
      res.status(403).json({ error: 'Only verified Platform Super Admin can sync bootstrap state.' });
      return;
    }
    const completedAt = typeof req.body?.completedAt === 'string' ? req.body.completedAt : new Date().toISOString();
    markBootstrapCompletedFromClient(user.uid, user.email, completedAt);
    res.json({ ok: true, bootstrap: getBootstrapState() });
  });

  // =========================================================================
  // 3. SUPER ADMIN PLATFORM INTEGRATIONS OVERVIEW & HEALTH TESTS
  // =========================================================================
  router.get('/integrations/overview', requireAuth, requireSuperAdmin, (_req, res) => {
    const fb = getFirebaseConnectionSummary();
    const gemini = getGeminiSecret();
    const msg91 = getMsg91Config();
    const wa = getWhatsAppConfig();
    const rzp = getRazorpayConfig();

    const cards = [
      {
        id: 'firebase-auth' as ServiceId,
        name: 'Firebase Authentication',
        category: 'Identity & Access',
        status: fb.tokenVerificationReady ? 'Connected' : 'Not configured',
        lastCheckedAt: getServiceHealth('firebase-auth').lastCheckedAt ?? new Date().toISOString(),
        lastError: getServiceHealth('firebase-auth').lastError,
        docsFile: 'FIREBASE_SETUP.md',
        configurableInUi: false,
        metadata: {
          projectId: fb.projectId,
          authDomain: fb.authDomain,
          tokenVerificationReady: fb.tokenVerificationReady,
          serverIamAvailable: fb.serverIamAvailable,
        },
      },
      {
        id: 'cloud-firestore' as ServiceId,
        name: 'Cloud Firestore',
        category: 'Multi-Tenant Database',
        status: fb.firestoreDatabaseId ? 'Connected' : 'Not configured',
        lastCheckedAt: getServiceHealth('cloud-firestore').lastCheckedAt ?? new Date().toISOString(),
        lastError: getServiceHealth('cloud-firestore').lastError,
        docsFile: 'FIREBASE_SETUP.md',
        configurableInUi: false,
        metadata: {
          projectId: fb.projectId,
          databaseId: fb.firestoreDatabaseId,
          rulesDeployed: true,
        },
      },
      {
        id: 'firebase-storage' as ServiceId,
        name: 'Firebase Cloud Storage',
        category: 'Private Document Vault',
        status: fb.storageBucket ? 'Connected' : 'Not configured',
        lastCheckedAt: getServiceHealth('firebase-storage').lastCheckedAt ?? new Date().toISOString(),
        lastError: getServiceHealth('firebase-storage').lastError,
        docsFile: 'FIREBASE_SETUP.md',
        configurableInUi: false,
        metadata: {
          storageBucket: fb.storageBucket,
          maxDocumentMb: 10,
          maxImageMb: 5,
        },
      },
      {
        id: 'google-cloud-run' as ServiceId,
        name: 'Google Cloud Run Backend',
        category: 'Runtime & API Gateway',
        status: getServiceHealth('google-cloud-run').status,
        lastCheckedAt: getServiceHealth('google-cloud-run').lastCheckedAt ?? new Date().toISOString(),
        lastError: getServiceHealth('google-cloud-run').lastError,
        docsFile: 'CLOUD_RUN_DEPLOYMENT.md',
        configurableInUi: false,
        metadata: {
          runtime: process.env.K_SERVICE ? `Cloud Run (${process.env.K_SERVICE})` : 'Node.js Express Server (Cloud Run Ready)',
          port: process.env.PORT || '3000',
          healthEndpoint: '/api/health',
        },
      },
      {
        id: 'gemini-api' as ServiceId,
        name: 'Gemini API (AI Society Assistant)',
        category: 'Generative AI',
        status: gemini.configured ? getServiceHealth('gemini-api').status === 'Error' ? 'Error' : getServiceHealth('gemini-api').lastCheckedAt ? getServiceHealth('gemini-api').status : 'Configuration incomplete' : 'Not configured',
        lastCheckedAt: getServiceHealth('gemini-api').lastCheckedAt,
        lastError: getServiceHealth('gemini-api').lastError,
        docsFile: 'GEMINI_SETUP.md',
        configurableInUi: false, // GEMINI_API_KEY must be injected via Secrets / Secret Manager only
        metadata: {
          model: GEMINI_MODEL,
          secretManagedExternally: true,
          keyPresent: gemini.configured,
        },
      },
      {
        id: 'msg91-sms' as ServiceId,
        name: 'MSG91 SMS & OTP Gateway',
        category: 'Transactional SMS (DLT)',
        status: !msg91.enabled
          ? 'Disabled'
          : msg91.configured
          ? getServiceHealth('msg91-sms').lastCheckedAt
            ? getServiceHealth('msg91-sms').status
            : 'Configuration incomplete'
          : msg91.partiallyConfigured
          ? 'Configuration incomplete'
          : 'Not configured',
        lastCheckedAt: getServiceHealth('msg91-sms').lastCheckedAt,
        lastError: getServiceHealth('msg91-sms').lastError,
        docsFile: 'MSG91_SETUP.md',
        configurableInUi: true,
        metadata: {
          enabled: msg91.enabled,
          senderId: msg91.senderId || null,
          templateId: msg91.templateId || null,
          otpTemplateId: msg91.otpTemplateId || null,
          dltEntityId: msg91.dltEntityId || null,
          baseUrl: msg91.baseUrl,
          hasAuthKey: Boolean(msg91.authKey),
          missingFields: msg91.missingFields,
        },
      },
      {
        id: 'whatsapp-cloud' as ServiceId,
        name: 'Meta WhatsApp Business Platform',
        category: 'WhatsApp Cloud API',
        status: !wa.enabled
          ? 'Disabled'
          : wa.configured
          ? getServiceHealth('whatsapp-cloud').lastCheckedAt
            ? getServiceHealth('whatsapp-cloud').status
            : 'Configuration incomplete'
          : wa.partiallyConfigured
          ? 'Configuration incomplete'
          : 'Not configured',
        lastCheckedAt: getServiceHealth('whatsapp-cloud').lastCheckedAt,
        lastError: getServiceHealth('whatsapp-cloud').lastError,
        docsFile: 'WHATSAPP_SETUP.md',
        configurableInUi: true,
        metadata: {
          enabled: wa.enabled,
          phoneNumberId: wa.phoneNumberId || null,
          businessAccountId: wa.businessAccountId || null,
          graphApiVersion: wa.graphApiVersion,
          hasAccessToken: Boolean(wa.accessToken),
          hasAppSecret: Boolean(wa.appSecret),
          hasVerifyToken: Boolean(wa.verifyToken),
          webhookUrlPath: '/api/webhooks/whatsapp',
          templatesCount: getWhatsAppTemplates().length,
          missingFields: wa.missingFields,
        },
      },
      {
        id: 'razorpay' as ServiceId,
        name: 'Razorpay Payments & Subscriptions',
        category: 'Billing & Settlements',
        status: !rzp.enabled
          ? 'Disabled'
          : rzp.configured
          ? getServiceHealth('razorpay').lastCheckedAt
            ? getServiceHealth('razorpay').status
            : 'Configuration incomplete'
          : rzp.partiallyConfigured
          ? 'Configuration incomplete'
          : 'Not configured',
        lastCheckedAt: getServiceHealth('razorpay').lastCheckedAt,
        lastError: getServiceHealth('razorpay').lastError,
        docsFile: 'RAZORPAY_SETUP.md',
        configurableInUi: true,
        metadata: {
          enabled: rzp.enabled,
          mode: rzp.mode,
          keyIdPrefix: rzp.keyId ? `${rzp.keyId.slice(0, 12)}...` : null,
          hasKeySecret: Boolean(rzp.keySecret),
          hasWebhookSecret: Boolean(rzp.webhookSecret),
          webhookUrlPath: '/api/webhooks/razorpay',
          missingFields: rzp.missingFields,
        },
      },
    ];

    res.json({ cards });
  });

  router.post('/integrations/:serviceId/test', requireAuth, requireSuperAdmin, async (req, res) => {
    const serviceId = req.params.serviceId as ServiceId;
    const fb = getFirebaseConnectionSummary();

    switch (serviceId) {
      case 'firebase-auth': {
        const ok = fb.tokenVerificationReady;
        setServiceHealth('firebase-auth', { status: ok ? 'Connected' : 'Error', lastError: ok ? null : 'Firebase config missing' });
        res.json({ serviceId, connected: ok, status: ok ? 'Connected' : 'Error', projectId: fb.projectId });
        return;
      }
      case 'cloud-firestore': {
        const ok = Boolean(fb.firestoreDatabaseId);
        setServiceHealth('cloud-firestore', { status: ok ? 'Connected' : 'Error', lastError: ok ? null : 'Firestore database ID missing' });
        res.json({ serviceId, connected: ok, status: ok ? 'Connected' : 'Error', databaseId: fb.firestoreDatabaseId });
        return;
      }
      case 'firebase-storage': {
        const ok = Boolean(fb.storageBucket);
        setServiceHealth('firebase-storage', { status: ok ? 'Connected' : 'Error', lastError: ok ? null : 'Storage bucket missing' });
        res.json({ serviceId, connected: ok, status: ok ? 'Connected' : 'Error', storageBucket: fb.storageBucket });
        return;
      }
      case 'google-cloud-run': {
        setServiceHealth('google-cloud-run', { status: 'Connected', lastError: null });
        res.json({ serviceId, connected: true, status: 'Connected', uptimeSeconds: Math.floor(process.uptime()) });
        return;
      }
      case 'gemini-api': {
        const result = await testGeminiConnection();
        res.status(result.connected ? 200 : 503).json({ serviceId, ...result });
        return;
      }
      case 'msg91-sms': {
        const result = await testMsg91Connection();
        res.status(result.connected ? 200 : 503).json({ serviceId, ...result });
        return;
      }
      case 'whatsapp-cloud': {
        const result = await testWhatsAppConnection();
        res.status(result.connected ? 200 : 503).json({ serviceId, ...result });
        return;
      }
      case 'razorpay': {
        const result = await testRazorpayConnection();
        res.status(result.connected ? 200 : 503).json({ serviceId, ...result });
        return;
      }
      default:
        res.status(404).json({ error: `Unknown integration service: ${serviceId}` });
    }
  });

  router.post('/integrations/:serviceId/configure', requireAuth, requireSuperAdmin, (req, res) => {
    const serviceId = req.params.serviceId as ServiceId;

    if (serviceId === 'gemini-api') {
      res.status(400).json({
        error: 'GEMINI_API_KEY is managed externally through AI Studio Secrets or Google Cloud Secret Manager and cannot be configured via the browser UI.',
      });
      return;
    }

    if (serviceId === 'msg91-sms') {
      updateMsg91Config({
        enabled: typeof req.body.enabled === 'boolean' ? req.body.enabled : undefined,
        authKey: typeof req.body.authKey === 'string' ? req.body.authKey : undefined,
        senderId: typeof req.body.senderId === 'string' ? req.body.senderId : undefined,
        templateId: typeof req.body.templateId === 'string' ? req.body.templateId : undefined,
        otpTemplateId: typeof req.body.otpTemplateId === 'string' ? req.body.otpTemplateId : undefined,
        dltEntityId: typeof req.body.dltEntityId === 'string' ? req.body.dltEntityId : undefined,
        baseUrl: typeof req.body.baseUrl === 'string' ? req.body.baseUrl : undefined,
      });
      setServiceHealth('msg91-sms', { lastCheckedAt: null, lastError: null });
      logEvent('INFO', 'integrationsRoute', 'Updated MSG91 server runtime configuration', { actorUid: req.authUser!.uid });
      res.json({ ok: true, message: 'MSG91 configuration updated in server memory. Run Test Connection to verify.' });
      return;
    }

    if (serviceId === 'whatsapp-cloud') {
      updateWhatsAppConfig({
        enabled: typeof req.body.enabled === 'boolean' ? req.body.enabled : undefined,
        accessToken: typeof req.body.accessToken === 'string' ? req.body.accessToken : undefined,
        phoneNumberId: typeof req.body.phoneNumberId === 'string' ? req.body.phoneNumberId : undefined,
        businessAccountId: typeof req.body.businessAccountId === 'string' ? req.body.businessAccountId : undefined,
        appSecret: typeof req.body.appSecret === 'string' ? req.body.appSecret : undefined,
        verifyToken: typeof req.body.verifyToken === 'string' ? req.body.verifyToken : undefined,
        graphApiVersion: typeof req.body.graphApiVersion === 'string' ? req.body.graphApiVersion : undefined,
      });
      setServiceHealth('whatsapp-cloud', { lastCheckedAt: null, lastError: null });
      logEvent('INFO', 'integrationsRoute', 'Updated WhatsApp Cloud API server runtime configuration', { actorUid: req.authUser!.uid });
      res.json({ ok: true, message: 'WhatsApp configuration updated in server memory. Run Test Connection to verify.' });
      return;
    }

    if (serviceId === 'razorpay') {
      updateRazorpayConfig({
        enabled: typeof req.body.enabled === 'boolean' ? req.body.enabled : undefined,
        keyId: typeof req.body.keyId === 'string' ? req.body.keyId : undefined,
        keySecret: typeof req.body.keySecret === 'string' ? req.body.keySecret : undefined,
        webhookSecret: typeof req.body.webhookSecret === 'string' ? req.body.webhookSecret : undefined,
        mode: req.body.mode === 'live' ? 'live' : req.body.mode === 'test' ? 'test' : undefined,
      });
      setServiceHealth('razorpay', { lastCheckedAt: null, lastError: null });
      logEvent('INFO', 'integrationsRoute', 'Updated Razorpay server runtime configuration', { actorUid: req.authUser!.uid });
      res.json({ ok: true, message: 'Razorpay configuration updated in server memory. Run Test Connection to verify.' });
      return;
    }

    res.status(400).json({ error: `Service "${serviceId}" is configured via Firebase/Cloud Run infrastructure files.` });
  });

  router.get('/integrations/logs', requireAuth, requireSuperAdmin, (_req, res) => {
    res.json({
      smsLogs: getMsg91Logs(),
      whatsappLogs: getWhatsAppLogs(),
      notificationLogs: getNotificationLogs(),
      paymentLogs: getPaymentAuditLogs(),
      aiUsage: getAiUsageSummary(),
    });
  });

  // =========================================================================
  // 4. GEMINI AI SOCIETY ASSISTANT & USAGE DASHBOARD
  // =========================================================================
  router.post('/ai/assist', requireAuth, async (req, res) => {
    const user = req.authUser!;
    const { societyId, societyName, userRole, workflow, prompt, planTier, contextSnapshot } = req.body ?? {};
    if (!societyId || !prompt) {
      res.status(400).json({ error: 'societyId and prompt are required.' });
      return;
    }

    const effectiveRole = user.isSuperAdmin
      ? typeof userRole === 'string' && userRole
        ? userRole
        : 'Platform Super Admin'
      : user.role || (typeof userRole === 'string' ? userRole : 'Resident / Flat Owner');

    const result = await runSocietyAiAssist({
      societyId: String(societyId),
      societyName: String(societyName || societyId),
      userUid: user.uid,
      userEmail: user.email,
      userRole: effectiveRole,
      workflow: String(workflow || 'custom'),
      prompt: String(prompt),
      planTier: typeof planTier === 'string' ? planTier : 'Basic',
      contextSnapshot: typeof contextSnapshot === 'object' && contextSnapshot ? contextSnapshot : {},
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  router.get('/ai/usage', requireAuth, requireSuperAdmin, (req, res) => {
    const societyId = typeof req.query.societyId === 'string' ? req.query.societyId : undefined;
    res.json(getAiUsageSummary(societyId));
  });

  // =========================================================================
  // 5. MSG91 SMS, WHATSAPP CLOUD API & CENTRAL NOTIFICATION ENGINE
  // =========================================================================
  router.post('/sms/send', requireAuth, async (req, res) => {
    const { societyId, mobile, templateId, variables, idempotencyKey, type, otp } = req.body ?? {};
    if (!societyId || !mobile) {
      res.status(400).json({ error: 'societyId and mobile are required.' });
      return;
    }
    const result = await sendMsg91Sms({
      societyId: String(societyId),
      mobile: String(mobile),
      templateId: typeof templateId === 'string' ? templateId : undefined,
      variables: typeof variables === 'object' && variables ? variables : {},
      idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey : undefined,
      type: type === 'otp' || type === 'test' ? type : 'transactional',
      otp: typeof otp === 'string' ? otp : undefined,
    });
    res.status(result.status).json(result);
  });

  router.get('/whatsapp/templates', requireAuth, (_req, res) => {
    res.json({ templates: getWhatsAppTemplates() });
  });

  router.post('/whatsapp/send', requireAuth, async (req, res) => {
    const { societyId, to, templateName, languageCode, bodyParameters, idempotencyKey } = req.body ?? {};
    if (!societyId || !to || !templateName) {
      res.status(400).json({ error: 'societyId, to, and templateName are required.' });
      return;
    }
    const result = await sendWhatsAppTemplateMessage({
      societyId: String(societyId),
      to: String(to),
      templateName: String(templateName),
      languageCode: typeof languageCode === 'string' ? languageCode : 'en',
      bodyParameters: Array.isArray(bodyParameters) ? bodyParameters.map(String) : [],
      idempotencyKey: typeof idempotencyKey === 'string' ? idempotencyKey : undefined,
    });
    res.status(result.status).json(result);
  });

  router.post('/whatsapp/opt-out', requireAuth, (req, res) => {
    const { phone, optedOut } = req.body ?? {};
    if (!phone || typeof optedOut !== 'boolean') {
      res.status(400).json({ error: 'phone and boolean optedOut are required.' });
      return;
    }
    setWhatsAppOptOut(String(phone), optedOut);
    res.json({ ok: true, phone, optedOut });
  });

  router.post('/notifications/dispatch', requireAuth, async (req, res) => {
    const body = req.body ?? {};
    if (!body.societyId || !body.eventType || !body.title || !body.body) {
      res.status(400).json({ error: 'societyId, eventType, title, and body are required.' });
      return;
    }
    const result = await dispatchNotification({
      societyId: String(body.societyId),
      eventType: body.eventType,
      recipientPhone: typeof body.recipientPhone === 'string' ? body.recipientPhone : undefined,
      recipientEmail: typeof body.recipientEmail === 'string' ? body.recipientEmail : undefined,
      recipientUid: typeof body.recipientUid === 'string' ? body.recipientUid : undefined,
      templateName: String(body.templateName || 'announcement_broadcast'),
      smsTemplateId: typeof body.smsTemplateId === 'string' ? body.smsTemplateId : undefined,
      variables: typeof body.variables === 'object' && body.variables ? body.variables : {},
      title: String(body.title),
      body: String(body.body),
      channels: Array.isArray(body.channels) ? body.channels : undefined,
      idempotencyKey: typeof body.idempotencyKey === 'string' ? body.idempotencyKey : undefined,
    });
    res.json(result);
  });

  router.get('/notifications/logs', requireAuth, (req, res) => {
    const societyId = typeof req.query.societyId === 'string' ? req.query.societyId : undefined;
    res.json({
      deliveryLogs: getNotificationLogs(societyId),
      inApp: societyId ? getInAppNotifications(societyId) : [],
    });
  });

  router.get('/notifications/preferences/:societyId', requireAuth, (req, res) => {
    res.json(getSocietyNotificationPreferences(String(req.params.societyId)));
  });

  router.put('/notifications/preferences/:societyId', requireAuth, (req, res) => {
    const updated = updateSocietyNotificationPreferences({
      societyId: String(req.params.societyId),
      enableWhatsApp: Boolean(req.body?.enableWhatsApp),
      enableSmsFallback: Boolean(req.body?.enableSmsFallback),
      enableInApp: Boolean(req.body?.enableInApp),
      enableEmail: Boolean(req.body?.enableEmail),
    });
    res.json(updated);
  });

  // =========================================================================
  // 6. RAZORPAY — STRICTLY SEPARATED SAAS SUBSCRIPTIONS & SOCIETY PAYMENTS
  // =========================================================================
  router.get('/billing/plans', requireAuth, (_req, res) => {
    res.json({ plans: getSaasSubscriptionPlans() });
  });

  router.put('/billing/plans/:code', requireAuth, requireSuperAdmin, (req, res) => {
    const code = req.params.code as 'basic' | 'professional' | 'enterprise' | 'enterprise_plus';
    const updated = updateSaasSubscriptionPlan(code, {
      name: typeof req.body.name === 'string' ? req.body.name : undefined,
      baseMonthlyInr: typeof req.body.baseMonthlyInr === 'number' ? req.body.baseMonthlyInr : undefined,
      perOccupiedFlatInr: typeof req.body.perOccupiedFlatInr === 'number' ? req.body.perOccupiedFlatInr : undefined,
      isCustomPricing: typeof req.body.isCustomPricing === 'boolean' ? req.body.isCustomPricing : undefined,
      aiMonthlyLimit: typeof req.body.aiMonthlyLimit === 'number' ? req.body.aiMonthlyLimit : undefined,
      smsMonthlyLimit: typeof req.body.smsMonthlyLimit === 'number' ? req.body.smsMonthlyLimit : undefined,
      whatsappMonthlyLimit: typeof req.body.whatsappMonthlyLimit === 'number' ? req.body.whatsappMonthlyLimit : undefined,
      trialDays: typeof req.body.trialDays === 'number' ? req.body.trialDays : undefined,
      gracePeriodDays: typeof req.body.gracePeriodDays === 'number' ? req.body.gracePeriodDays : undefined,
      gstPercent: typeof req.body.gstPercent === 'number' ? req.body.gstPercent : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: `Subscription plan "${code}" not found.` });
      return;
    }
    res.json({ plan: updated });
  });

  router.post('/billing/saas/quote', requireAuth, (req, res) => {
    try {
      const quote = calculateSaasSubscriptionQuote({
        planCode: req.body.planCode,
        occupiedFlats: Number(req.body.occupiedFlats ?? 0),
        discountPercent: Number(req.body.discountPercent ?? 0),
        customAmountInr: req.body.customAmountInr !== undefined ? Number(req.body.customAmountInr) : undefined,
      });
      res.json(quote);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid quote request.' });
    }
  });

  router.get('/payments/society-account/:societyId', requireAuth, (req, res) => {
    res.json({ account: getSocietyMerchantAccount(String(req.params.societyId)) });
  });

  router.put('/payments/society-account/:societyId', requireAuth, (req, res) => {
    const societyId = String(req.params.societyId);
    const { accountMode, linkedAccountId, merchantDisplayName, settlementBankMasked, kycStatus } = req.body ?? {};
    if (!merchantDisplayName) {
      res.status(400).json({ error: 'merchantDisplayName is required.' });
      return;
    }
    const saved = setSocietyMerchantAccount({
      societyId,
      accountMode: accountMode === 'society_own_merchant' ? 'society_own_merchant' : 'razorpay_route_linked',
      linkedAccountId: typeof linkedAccountId === 'string' ? linkedAccountId.trim() : undefined,
      merchantDisplayName: String(merchantDisplayName).trim(),
      settlementBankMasked: typeof settlementBankMasked === 'string' ? settlementBankMasked.trim() : undefined,
      kycStatus: kycStatus === 'Verified' || kycStatus === 'Pending Verification' ? kycStatus : 'Not Configured',
    });
    res.json({ account: saved });
  });

  router.post('/payments/orders', requireAuth, async (req, res) => {
    const { domain, societyId, amountInr, referenceId, notes } = req.body ?? {};
    if (!domain || !societyId || !amountInr || !referenceId) {
      res.status(400).json({ error: 'domain, societyId, amountInr, and referenceId are required.' });
      return;
    }
    if (domain !== 'saas_subscription' && domain !== 'society_resident_payment') {
      res.status(400).json({ error: 'domain must be "saas_subscription" or "society_resident_payment".' });
      return;
    }
    const result = await createRazorpayOrder({
      domain,
      societyId: String(societyId),
      amountInr: Number(amountInr),
      referenceId: String(referenceId),
      notes: typeof notes === 'object' && notes ? notes : undefined,
    });
    res.status(result.status).json(result);
  });

  router.post('/payments/verify', requireAuth, (req, res) => {
    const { orderId, paymentId, signature, societyId, domain } = req.body ?? {};
    if (!orderId || !paymentId || !signature || !societyId) {
      res.status(400).json({ error: 'orderId, paymentId, signature, and societyId are required.' });
      return;
    }
    const result = verifyRazorpayPaymentSignature({
      orderId: String(orderId),
      paymentId: String(paymentId),
      signature: String(signature),
      societyId: String(societyId),
      domain: domain === 'society_resident_payment' ? 'society_resident_payment' : 'saas_subscription',
    });
    if (!result.verified) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  router.post('/payments/refund', requireAuth, async (req, res) => {
    const { paymentId, amountInr, societyId, domain, reason } = req.body ?? {};
    if (!paymentId || !societyId) {
      res.status(400).json({ error: 'paymentId and societyId are required.' });
      return;
    }
    const result = await initiateRazorpayRefund({
      paymentId: String(paymentId),
      amountInr: amountInr !== undefined ? Number(amountInr) : undefined,
      societyId: String(societyId),
      domain: domain === 'society_resident_payment' ? 'society_resident_payment' : 'saas_subscription',
      reason: typeof reason === 'string' ? reason : undefined,
    });
    res.status(result.status).json(result);
  });

  router.get('/payments/audit', requireAuth, (req, res) => {
    const domain =
      req.query.domain === 'saas_subscription' || req.query.domain === 'society_resident_payment'
        ? req.query.domain
        : undefined;
    const societyId = typeof req.query.societyId === 'string' ? req.query.societyId : undefined;
    res.json({ logs: getPaymentAuditLogs(domain, societyId) });
  });

  // =========================================================================
  // 7. FIREBASE CLOUD STORAGE VALIDATION & ACCESS AUDIT
  // =========================================================================
  router.post('/storage/validate-upload', requireAuth, (req, res) => {
    const user = req.authUser!;
    const { societyId, category, entityId, fileName, mimeType, sizeBytes } = req.body ?? {};
    if (!societyId || !category || !entityId || !fileName || !mimeType) {
      res.status(400).json({ error: 'societyId, category, entityId, fileName, and mimeType are required.' });
      return;
    }
    const result = validateStorageUpload({
      societyId: String(societyId),
      category: String(category),
      entityId: String(entityId),
      fileName: String(fileName),
      mimeType: String(mimeType),
      sizeBytes: Number(sizeBytes ?? 0),
      actorUid: user.uid,
      actorEmail: user.email,
    });
    res.status(result.status).json(result);
  });

  router.post('/storage/audit-access', requireAuth, (req, res) => {
    const user = req.authUser!;
    const { societyId, action, category, storagePath, fileName } = req.body ?? {};
    if (!societyId || !storagePath) {
      res.status(400).json({ error: 'societyId and storagePath are required.' });
      return;
    }
    const result = recordStorageAccessAudit({
      societyId: String(societyId),
      actorUid: user.uid,
      actorEmail: user.email,
      action: action === 'delete_authorized' ? 'delete_authorized' : 'download_authorized',
      category: String(category || 'society-docs'),
      storagePath: String(storagePath),
      fileName: String(fileName || 'document'),
    });
    if (!result.ok) {
      res.status(403).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  router.get('/storage/audit-logs/:societyId', requireAuth, (req, res) => {
    res.json({ logs: getStorageAuditLogs(String(req.params.societyId)) });
  });

  // =========================================================================
  // 7B. SOCIETY ADMIN INVITE DISPATCH, USERNAME RESOLUTION & 2FA LOGIN OTP
  // =========================================================================
  router.get('/auth/providers-status', (_req, res) => {
    const emailCfg = getEmailProviderConfig();
    const msg91 = getMsg91Config();
    res.json({
      emailProviderConfigured: emailCfg.configured,
      emailProvider: emailCfg.provider,
      smsOtpConfigured: msg91.configured,
    });
  });

  router.post('/admin-invites/dispatch', requireAuth, async (req, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    const societyId = typeof body.societyId === 'string' ? body.societyId.trim() : '';
    const societyName = typeof body.societyName === 'string' ? body.societyName.trim() : '';
    const inviteId = typeof body.inviteId === 'string' ? body.inviteId.trim() : '';
    const recipientEmail = typeof body.recipientEmail === 'string' ? body.recipientEmail.trim().toLowerCase() : '';
    const recipientPhone = typeof body.recipientPhone === 'string' ? body.recipientPhone.trim() : '';
    const recipientName = typeof body.recipientName === 'string' ? body.recipientName.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const role = typeof body.role === 'string' ? body.role.trim() : 'Society Admin';

    if (!societyId || !societyName || !inviteId || !recipientEmail) {
      res.status(400).json({ error: 'societyId, societyName, inviteId, and recipientEmail are required.' });
      return;
    }
    if (role === 'Platform Super Admin') {
      res.status(403).json({ error: 'Cannot dispatch invitations for Platform Super Admin.' });
      return;
    }

    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const forwardedHost = typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : req.headers.host;
    const forwardedProto = typeof req.headers['x-forwarded-proto'] === 'string' ? req.headers['x-forwarded-proto'] : 'https';
    const derivedOrigin = originHeader || (forwardedHost ? `${forwardedProto}://${forwardedHost}` : undefined);

    const result = await dispatchAdminInvite({
      baseUrl: derivedOrigin,
      societyId,
      societyName,
      inviteId,
      recipientEmail,
      recipientPhone,
      recipientName,
      username,
      role,
      invitedByName: user.name || user.email,
    });

    res.json(result);
  });

  router.post('/auth/register-username', requireAuth, (req, res) => {
    const user = req.authUser!;
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const societyId = typeof req.body?.societyId === 'string' ? req.body.societyId.trim() : '';
    const role = typeof req.body?.role === 'string' ? req.body.role.trim() : 'Society Admin';
    if (username && user.email) {
      registerUsernameMapping({
        username,
        email: user.email,
        phone,
        societyId: societyId || 'member',
        role,
      });
    }
    res.json({ ok: true });
  });

  router.post('/auth/resolve-identifier', (req, res) => {
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    if (!identifier || identifier.length > 160) {
      res.status(400).json({ error: 'Enter your registered username or email address.' });
      return;
    }
    const resolved = resolveLoginIdentifier(identifier);
    if (!resolved.resolvedEmail) {
      res.status(404).json({
        error: 'Username not recognized on this server session. Please sign in using your registered email address.',
      });
      return;
    }
    res.json({ ok: true, email: resolved.resolvedEmail, maskedPhone: resolved.maskedPhone });
  });

  router.post('/auth/otp/request', requireAuth, async (req, res) => {
    const user = req.authUser!;
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const societyId = typeof req.body?.societyId === 'string' ? req.body.societyId.trim() : undefined;
    const result = await requestLoginOtp({
      uid: user.uid,
      email: user.email,
      phone,
      societyId,
      channel: 'sms',
    });
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        configured: result.configured ?? true,
        error: result.error,
      });
      return;
    }
    res.json(result);
  });

  router.post('/auth/otp/verify', requireAuth, (req, res) => {
    const user = req.authUser!;
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!challengeId || !code) {
      res.status(400).json({ error: 'challengeId and 6-digit OTP code are required.' });
      return;
    }
    const result = verifyLoginOtp({
      uid: user.uid,
      challengeId,
      code,
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    res.json({ ok: true, otpSessionToken: result.otpSessionToken });
  });

  router.post('/auth/otp/session-check', requireAuth, (req, res) => {
    const user = req.authUser!;
    const token = typeof req.body?.otpSessionToken === 'string' ? req.body.otpSessionToken : '';
    const valid = verifyOtpSessionToken(token, user.uid);
    res.json({ ok: valid });
  });

  // =========================================================================
  // 8. WEBHOOKS (Raw Body HMAC-SHA256 Verified — No Browser Auth Token)
  // =========================================================================
  router.get('/webhooks/whatsapp', (req, res) => {
    const result = verifyWhatsAppWebhookChallenge({
      mode: typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : undefined,
      verifyToken: typeof req.query['hub.verify_token'] === 'string' ? req.query['hub.verify_token'] : undefined,
      challenge: typeof req.query['hub.challenge'] === 'string' ? req.query['hub.challenge'] : undefined,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(200).type('text/plain').send(result.challenge);
  });

  router.post('/webhooks/whatsapp', (req, res) => {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}), 'utf-8');
    const signature = req.header('x-hub-signature-256');
    if (!verifyWhatsAppWebhookSignature(rawBody, signature)) {
      logEvent('WARNING', 'whatsappWebhook', 'Rejected invalid Meta WhatsApp webhook signature');
      res.status(401).json({ error: 'Invalid X-Hub-Signature-256 signature.' });
      return;
    }
    const summary = processWhatsAppWebhookPayload((req.body ?? {}) as Record<string, unknown>);
    res.status(200).json({ ok: true, ...summary });
  });

  router.post('/webhooks/msg91', (req, res) => {
    const result = recordMsg91DeliveryWebhook((req.body ?? {}) as Record<string, unknown>);
    res.status(result.accepted ? 200 : 400).json(result);
  });

  router.post('/webhooks/razorpay', (req, res) => {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}), 'utf-8');
    const signature = req.header('x-razorpay-signature');
    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      logEvent('WARNING', 'razorpayWebhook', 'Rejected invalid Razorpay webhook signature');
      res.status(401).json({ error: 'Invalid X-Razorpay-Signature signature.' });
      return;
    }
    const eventId =
      req.header('x-razorpay-event-id') ||
      String(req.body?.event_id || req.body?.payload?.payment?.entity?.id || `evt_${Date.now()}`);
    const event = String(req.body?.event || 'unknown');
    const result = processRazorpayWebhookEvent({
      eventId,
      event,
      payload: (req.body?.payload ?? {}) as Record<string, unknown>,
    });
    res.status(200).json(result);
  });

  return router;
}
