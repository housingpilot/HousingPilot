import {
  ActivityLogEntry,
  AmcContract,
  Announcement,
  Asset,
  AssetCategory,
  Block,
  BudgetLine,
  Complaint,
  DemoUser,
  FacilityBooking,
  FinancialTransaction,
  Flat,
  MaintenanceInvoice,
  PatrolCheckpoint,
  PreventiveMaintenance,
  Resident,
  SecurityGuard,
  SecurityIncident,
  ShiftHandover,
  Society,
  SocietyMeeting,
  HousingPilotState,
  Vendor,
  VisitorRecord,
  WorkOrder,
} from '../types/models';

const S1 = 'soc-emerald-crest';
const S2 = 'soc-veridian-enclave';

const INDIAN_FIRST_NAMES = [
  'Aarav', 'Ananya', 'Rohan', 'Priya', 'Vikram', 'Neha', 'Siddharth', 'Kavita',
  'Arjun', 'Meera', 'Rajesh', 'Sunita', 'Nikhil', 'Pooja', 'Amit', 'Shruti',
  'Deepak', 'Divya', 'Pranav', 'Sneha', 'Manish', 'Ritu', 'Karan', 'Swati',
  'Suresh', 'Nandini', 'Harsh', 'Pallavi', 'Varun', 'Aarti', 'Gaurav', 'Aditi',
  'Vivek', 'Shilpa', 'Abhishek', 'Madhuri', 'Sandeep', 'Komal', 'Sameer', 'Bhavna',
  'Tushar', 'Rekha', 'Nitin', 'Sonal', 'Pankaj', 'Juhi', 'Ashish', 'Rashmi',
];

const INDIAN_LAST_NAMES = [
  'Kulkarni', 'Deshmukh', 'Joshi', 'Patil', 'Mehta', 'Sharma', 'Iyer', 'Nair',
  'Chatterjee', 'Banerjee', 'Rao', 'Reddy', 'Gupta', 'Verma', 'Kapoor', 'Malhotra',
  'Bhatia', 'Chauhan', 'Gokhale', 'Sawant', 'Kamble', 'Menon', 'Pillai', 'Shetty',
  'Bhatt', 'Tiwari', 'Srivastava', 'Agarwal', 'Bose', 'Dutta', 'Shinde', 'More',
];

const VEHICLE_MODELS_4W = [
  'Tata Nexon EV', 'Hyundai Creta', 'Maruti Grand Vitara', 'Honda City',
  'Mahindra XUV700', 'Kia Seltos', 'Toyota Hyryder', 'Skoda Slavia',
];

const VEHICLE_MODELS_2W = [
  'Ather 450X', 'Honda Activa 6G', 'TVS iQube', 'Royal Enfield Classic 350',
];

function buildEmeraldBlocksAndFlats(): {
  blocks: Block[];
  flats: Flat[];
  residents: Resident[];
} {
  const blockDefs = [
    { id: 'blk-ec-a', code: 'A', name: 'Block A — Gulmohar', supervisorName: 'Mahesh Sawant' },
    { id: 'blk-ec-b', code: 'B', name: 'Block B — Banyan', supervisorName: 'Mahesh Sawant' },
    { id: 'blk-ec-c', code: 'C', name: 'Block C — Cedar', supervisorName: 'Prakash Jadhav' },
    { id: 'blk-ec-d', code: 'D', name: 'Block D — Deodar', supervisorName: 'Prakash Jadhav' },
    { id: 'blk-ec-e', code: 'E', name: 'Block E — Ebony', supervisorName: 'Sandeep More' },
  ];

  const blocks: Block[] = blockDefs.map((b) => ({
    id: b.id,
    societyId: S1,
    name: b.name,
    code: b.code,
    floors: 5,
    flatsPerFloor: 4,
    liftCount: 2,
    supervisorName: b.supervisorName,
    createdAt: '2022-04-01T09:00:00Z',
    updatedAt: '2026-11-01T09:00:00Z',
  }));

  const flats: Flat[] = [];
  const residents: Resident[] = [];
  let idx = 0;

  for (const block of blocks) {
    for (let floor = 1; floor <= 5; floor++) {
      for (let unit = 1; unit <= 4; unit++) {
        idx++;
        const flatNumber = `${block.code}-${floor}0${unit}`;
        const flatId = `flt-ec-${block.code.toLowerCase()}${floor}0${unit}`;
        const first = INDIAN_FIRST_NAMES[(idx * 7) % INDIAN_FIRST_NAMES.length];
        const last = INDIAN_LAST_NAMES[(idx * 5) % INDIAN_LAST_NAMES.length];
        const ownerName = `${first} ${last}`;
        const phoneSuffix = String(400000 + idx * 1739).slice(0, 6);
        const ownerPhone = `+91 9820${phoneSuffix}`;
        const ownerEmail = `${first.toLowerCase()}.${last.toLowerCase()}${idx}@example.in`;

        // Deterministic distribution: ~64% Owner Occupied, ~24% Tenant Occupied, ~12% Vacant
        const mod = idx % 17;
        const occupancyStatus =
          mod === 0 || mod === 9
            ? 'Vacant'
            : mod === 3 || mod === 7 || mod === 11 || mod === 14
              ? 'Tenant Occupied'
              : 'Owner Occupied';

        const config = unit === 1 || unit === 4 ? '3 BHK' : floor === 5 && unit === 2 ? '4 BHK' : '2 BHK';
        const areaSqFt = config === '4 BHK' ? 1850 : config === '3 BHK' ? 1480 : 1120;
        const parkingSlot = `P${block.code}-${String((floor - 1) * 4 + unit).padStart(2, '0')}`;

        const tenantFirst = INDIAN_FIRST_NAMES[(idx * 11 + 3) % INDIAN_FIRST_NAMES.length];
        const tenantLast = INDIAN_LAST_NAMES[(idx * 3 + 7) % INDIAN_LAST_NAMES.length];
        const tenantName = occupancyStatus === 'Tenant Occupied' ? `${tenantFirst} ${tenantLast}` : undefined;

        const occupancyHistory = [
          {
            id: `oh-${flatId}-1`,
            occupantName: ownerName,
            occupantType: 'Owner' as const,
            startDate: '2022-06-15',
            endDate: occupancyStatus === 'Owner Occupied' ? undefined : '2024-08-31',
            notes: 'Original possession handover',
          },
          ...(occupancyStatus === 'Tenant Occupied' && tenantName
            ? [
                {
                  id: `oh-${flatId}-2`,
                  occupantName: tenantName,
                  occupantType: 'Tenant' as const,
                  startDate: '2024-09-10',
                  notes: 'Registered 24-month Leave & License agreement verified',
                },
              ]
            : []),
        ];

        flats.push({
          id: flatId,
          societyId: S1,
          blockId: block.id,
          blockCode: block.code,
          floor,
          flatNumber,
          configuration: config,
          areaSqFt,
          ownerName,
          ownerPhone,
          ownerEmail,
          occupancyStatus,
          currentTenantName: tenantName,
          parkingSlot,
          intercomExt: `${block.code.charCodeAt(0) - 64}${floor}0${unit}`,
          occupancyHistory,
          createdAt: '2022-06-15T10:00:00Z',
          updatedAt: '2026-10-15T10:00:00Z',
        });

        if (occupancyStatus !== 'Vacant') {
          const isTenant = occupancyStatus === 'Tenant Occupied';
          const resName = isTenant && tenantName ? tenantName : ownerName;
          const resPhone = isTenant ? `+91 9765${String(510000 + idx * 1217).slice(0, 6)}` : ownerPhone;
          const resEmail = isTenant
            ? `${tenantFirst.toLowerCase()}.${tenantLast.toLowerCase()}${idx}@example.in`
            : ownerEmail;
          const emFirst = INDIAN_FIRST_NAMES[(idx * 13 + 1) % INDIAN_FIRST_NAMES.length];
          const familyCount = (idx % 4) + 1;
          const vehicles = [
            {
              type: (idx % 5 === 0 ? 'EV' : '4-Wheeler') as '4-Wheeler' | '2-Wheeler' | 'EV',
              registrationNumber: `MH12 ${String.fromCharCode(65 + (idx % 20))}${String.fromCharCode(65 + ((idx * 3) % 20))} ${String(1040 + idx * 37).slice(0, 4)}`,
              model: VEHICLE_MODELS_4W[idx % VEHICLE_MODELS_4W.length],
              parkingSlot,
            },
            ...(idx % 2 === 0
              ? [
                  {
                    type: '2-Wheeler' as const,
                    registrationNumber: `MH12 ${String.fromCharCode(68 + (idx % 15))}K ${String(2200 + idx * 19).slice(0, 4)}`,
                    model: VEHICLE_MODELS_2W[idx % VEHICLE_MODELS_2W.length],
                    parkingSlot: `${parkingSlot}-B`,
                  },
                ]
              : []),
          ];

          residents.push({
            id: `res-ec-${idx}`,
            societyId: S1,
            flatId,
            flatNumber,
            blockCode: block.code,
            name: resName,
            status: isTenant ? 'Tenant' : 'Owner',
            phone: resPhone,
            email: resEmail,
            familyMembers: familyCount,
            familyNames:
              familyCount === 1
                ? [resName]
                : [resName, `${INDIAN_FIRST_NAMES[(idx + 4) % INDIAN_FIRST_NAMES.length]} ${resName.split(' ')[1]}`],
            emergencyContactName: `${emFirst} ${resName.split(' ')[1]}`,
            emergencyContactPhone: `+91 9811${String(300000 + idx * 911).slice(0, 6)}`,
            vehicles,
            occupancyStartDate: isTenant ? '2024-09-10' : '2022-06-15',
            isActive: true,
            createdAt: '2024-09-10T09:00:00Z',
            updatedAt: '2026-11-01T09:00:00Z',
          });
        }
      }
    }
  }

  // Ensure A-101 and B-203 match our demo Resident Owner and Tenant users explicitly
  const flatA101 = flats.find((f) => f.flatNumber === 'A-101');
  if (flatA101) {
    flatA101.ownerName = 'Rohan Deshmukh';
    flatA101.occupancyStatus = 'Owner Occupied';
    flatA101.currentTenantName = undefined;
  }
  const resA101 = residents.find((r) => r.flatNumber === 'A-101');
  if (resA101) {
    resA101.name = 'Rohan Deshmukh';
    resA101.status = 'Owner';
    resA101.email = 'rohan.deshmukh@example.in';
    resA101.phone = '+91 98204 11201';
  }

  const flatB203 = flats.find((f) => f.flatNumber === 'B-203');
  if (flatB203) {
    flatB203.occupancyStatus = 'Tenant Occupied';
    flatB203.currentTenantName = 'Ananya Iyer';
  }
  const resB203 = residents.find((r) => r.flatNumber === 'B-203');
  if (resB203) {
    resB203.name = 'Ananya Iyer';
    resB203.status = 'Tenant';
    resB203.email = 'ananya.iyer@example.in';
    resB203.phone = '+91 97652 88203';
  }

  return { blocks, flats, residents };
}

function buildVeridianBlocksAndFlats(): {
  blocks: Block[];
  flats: Flat[];
  residents: Resident[];
} {
  const blockDefs = [
    { id: 'blk-ve-t1', code: 'T1', name: 'Tower 1 — Maple', supervisorName: 'Karthik Gowda' },
    { id: 'blk-ve-t2', code: 'T2', name: 'Tower 2 — Olive', supervisorName: 'Karthik Gowda' },
    { id: 'blk-ve-t3', code: 'T3', name: 'Tower 3 — Palm', supervisorName: 'Ramesh Rao' },
  ];

  const blocks: Block[] = blockDefs.map((b) => ({
    id: b.id,
    societyId: S2,
    name: b.name,
    code: b.code,
    floors: 3,
    flatsPerFloor: 4,
    liftCount: 2,
    supervisorName: b.supervisorName,
    createdAt: '2023-08-01T09:00:00Z',
    updatedAt: '2026-11-01T09:00:00Z',
  }));

  const flats: Flat[] = [];
  const residents: Resident[] = [];
  let idx = 0;

  for (const block of blocks) {
    for (let floor = 1; floor <= 3; floor++) {
      for (let unit = 1; unit <= 4; unit++) {
        idx++;
        const flatNumber = `${block.code}-${floor}0${unit}`;
        const flatId = `flt-ve-${block.code.toLowerCase()}-${floor}0${unit}`;
        const first = INDIAN_FIRST_NAMES[(idx * 5 + 10) % INDIAN_FIRST_NAMES.length];
        const last = INDIAN_LAST_NAMES[(idx * 7 + 4) % INDIAN_LAST_NAMES.length];
        const ownerName = `${first} ${last}`;
        const occupancyStatus = idx % 8 === 0 ? 'Vacant' : idx % 3 === 0 ? 'Tenant Occupied' : 'Owner Occupied';
        const tenantName = occupancyStatus === 'Tenant Occupied' ? `${INDIAN_FIRST_NAMES[(idx + 9) % INDIAN_FIRST_NAMES.length]} Nair` : undefined;

        flats.push({
          id: flatId,
          societyId: S2,
          blockId: block.id,
          blockCode: block.code,
          floor,
          flatNumber,
          configuration: unit % 2 === 0 ? '3 BHK' : '2 BHK',
          areaSqFt: unit % 2 === 0 ? 1560 : 1190,
          ownerName,
          ownerPhone: `+91 9900${String(210000 + idx * 1423).slice(0, 6)}`,
          ownerEmail: `${first.toLowerCase()}.${last.toLowerCase()}${idx}@veridian-demo.in`,
          occupancyStatus,
          currentTenantName: tenantName,
          parkingSlot: `B1-${block.code}-${floor}0${unit}`,
          intercomExt: `5${idx.toString().padStart(2, '0')}`,
          occupancyHistory: [
            {
              id: `oh-ve-${idx}`,
              occupantName: ownerName,
              occupantType: 'Owner',
              startDate: '2023-10-01',
              notes: 'Handover complete',
            },
          ],
          createdAt: '2023-10-01T09:00:00Z',
          updatedAt: '2026-10-10T09:00:00Z',
        });

        if (occupancyStatus !== 'Vacant') {
          const resName = tenantName || ownerName;
          residents.push({
            id: `res-ve-${idx}`,
            societyId: S2,
            flatId,
            flatNumber,
            blockCode: block.code,
            name: resName,
            status: tenantName ? 'Tenant' : 'Owner',
            phone: `+91 9900${String(310000 + idx * 1117).slice(0, 6)}`,
            email: `${resName.toLowerCase().replace(/\s+/g, '.')}${idx}@veridian-demo.in`,
            familyMembers: (idx % 3) + 2,
            familyNames: [resName],
            emergencyContactName: `Suresh ${last}`,
            emergencyContactPhone: `+91 9845${String(110000 + idx * 719).slice(0, 6)}`,
            vehicles: [
              {
                type: '4-Wheeler',
                registrationNumber: `KA03 MV ${String(3000 + idx * 41).slice(0, 4)}`,
                model: VEHICLE_MODELS_4W[idx % VEHICLE_MODELS_4W.length],
                parkingSlot: `B1-${block.code}-${floor}0${unit}`,
              },
            ],
            occupancyStartDate: '2024-01-15',
            isActive: true,
            createdAt: '2024-01-15T09:00:00Z',
            updatedAt: '2026-11-01T09:00:00Z',
          });
        }
      }
    }
  }
  return { blocks, flats, residents };
}

function buildEmeraldAssets(vendors: Vendor[]): Asset[] {
  const byCat = (cat: Vendor['category']) => vendors.find((v) => v.category === cat);
  const liftV = byCat('Lift Maintenance')!;
  const cctvV = byCat('CCTV AMC')!;
  const elecV = byCat('Electrical')!;
  const plumbV = byCat('Plumbing')!;
  const fireV = byCat('Fire Safety')!;
  const civilV = byCat('Civil Maintenance')!;

  const assetSpecs: Array<{
    name: string;
    category: AssetCategory;
    blockCode: string;
    location: string;
    manufacturer: string;
    model: string;
    serial: string;
    install: string;
    warranty: string;
    vendor: Vendor;
    amcExpiry: string;
    status: Asset['status'];
  }> = [
    // 5 Lifts
    { name: 'Passenger Lift A-1', category: 'Lift', blockCode: 'A', location: 'Block A Main Lobby', manufacturer: 'KONE India', model: 'MonoSpace 500', serial: 'KN-EC-A01', install: '2022-03-10', warranty: '2025-03-10', vendor: liftV, amcExpiry: '2027-03-31', status: 'Operational' },
    { name: 'Service Lift B-2', category: 'Lift', blockCode: 'B', location: 'Block B Service Core', manufacturer: 'KONE India', model: 'MonoSpace 700', serial: 'KN-EC-B02', install: '2022-03-12', warranty: '2025-03-12', vendor: liftV, amcExpiry: '2027-03-31', status: 'Under Maintenance' },
    { name: 'Passenger Lift C-1', category: 'Lift', blockCode: 'C', location: 'Block C Main Lobby', manufacturer: 'KONE India', model: 'MonoSpace 500', serial: 'KN-EC-C01', install: '2022-03-14', warranty: '2025-03-14', vendor: liftV, amcExpiry: '2027-03-31', status: 'Operational' },
    { name: 'Passenger Lift D-1', category: 'Lift', blockCode: 'D', location: 'Block D Main Lobby', manufacturer: 'KONE India', model: 'MonoSpace 500', serial: 'KN-EC-D01', install: '2022-03-18', warranty: '2025-03-18', vendor: liftV, amcExpiry: '2027-03-31', status: 'Operational' },
    { name: 'Passenger Lift E-1', category: 'Lift', blockCode: 'E', location: 'Block E Main Lobby', manufacturer: 'KONE India', model: 'MonoSpace 500', serial: 'KN-EC-E01', install: '2022-03-22', warranty: '2025-03-22', vendor: liftV, amcExpiry: '2027-03-31', status: 'Needs Inspection' },
    // 5 CCTV Cameras
    { name: 'Main Gate ANPR Camera 01', category: 'CCTV Camera', blockCode: 'Common', location: 'Main Entrance Boom Barrier', manufacturer: 'Hikvision', model: 'DS-2CD7A26G0', serial: 'HK-ANPR-001', install: '2023-01-15', warranty: '2026-01-15', vendor: cctvV, amcExpiry: '2026-12-20', status: 'Operational' },
    { name: 'Basement Parking Dome Cam B1', category: 'CCTV Camera', blockCode: 'A', location: 'Basement Level 1 Ramp', manufacturer: 'Hikvision', model: 'DS-2CD2143G2', serial: 'HK-DM-014', install: '2023-01-15', warranty: '2026-01-15', vendor: cctvV, amcExpiry: '2026-12-20', status: 'Operational' },
    { name: 'Clubhouse Pool Deck PTZ Cam', category: 'CCTV Camera', blockCode: 'Common', location: 'Clubhouse Perimeter North', manufacturer: 'CP Plus', model: 'CP-UNP-2521', serial: 'CP-PTZ-007', install: '2023-02-05', warranty: '2026-02-05', vendor: cctvV, amcExpiry: '2026-12-20', status: 'Under Maintenance' },
    { name: 'Block C Lobby Bullet Cam', category: 'CCTV Camera', blockCode: 'C', location: 'Block C Ground Entrance', manufacturer: 'Hikvision', model: 'DS-2CD2043G2', serial: 'HK-BL-029', install: '2023-01-20', warranty: '2026-01-20', vendor: cctvV, amcExpiry: '2026-12-20', status: 'Operational' },
    { name: 'Rear Service Gate Cam 02', category: 'CCTV Camera', blockCode: 'E', location: 'Rear Delivery Gate', manufacturer: 'Hikvision', model: 'DS-2CD2043G2', serial: 'HK-BL-034', install: '2023-01-20', warranty: '2026-01-20', vendor: cctvV, amcExpiry: '2026-12-20', status: 'Operational' },
    // 2 NVRs
    { name: 'Primary 64-Ch Security NVR', category: 'NVR', blockCode: 'Common', location: 'Security Control Room', manufacturer: 'Hikvision', model: 'DS-9664NI-I8', serial: 'HK-NVR-901', install: '2023-01-15', warranty: '2026-01-15', vendor: cctvV, amcExpiry: '2026-12-20', status: 'Operational' },
    { name: 'Backup 32-Ch Perimeter NVR', category: 'NVR', blockCode: 'Common', location: 'Security Control Room Rack B', manufacturer: 'Hikvision', model: 'DS-7732NI-K4', serial: 'HK-NVR-902', install: '2023-01-15', warranty: '2026-01-15', vendor: cctvV, amcExpiry: '2026-12-20', status: 'Operational' },
    // 2 Generators
    { name: 'DG Set 250 kVA Primary', category: 'Generator', blockCode: 'Common', location: 'Utility Yard East', manufacturer: 'Kirloskar Green', model: 'KG1-250WS', serial: 'KG-250-8812', install: '2022-04-02', warranty: '2025-04-02', vendor: elecV, amcExpiry: '2027-01-15', status: 'Operational' },
    { name: 'DG Set 160 kVA Backup', category: 'Generator', blockCode: 'Common', location: 'Utility Yard West', manufacturer: 'Cummins India', model: 'C160D5P', serial: 'CM-160-4421', install: '2022-04-02', warranty: '2025-04-02', vendor: elecV, amcExpiry: '2027-01-15', status: 'Needs Inspection' },
    // 4 Water Pumps
    { name: 'Domestic Booster Pump Set A-B', category: 'Water Pump', blockCode: 'A', location: 'Underground Pump Room 1', manufacturer: 'Grundfos', model: 'Hydro MPC-E', serial: 'GF-WP-101', install: '2022-05-10', warranty: '2025-05-10', vendor: plumbV, amcExpiry: '2027-02-28', status: 'Operational' },
    { name: 'Domestic Booster Pump Set C-E', category: 'Water Pump', blockCode: 'C', location: 'Underground Pump Room 2', manufacturer: 'Grundfos', model: 'Hydro MPC-E', serial: 'GF-WP-102', install: '2022-05-10', warranty: '2025-05-10', vendor: plumbV, amcExpiry: '2027-02-28', status: 'Under Maintenance' },
    { name: 'Terrace Overhead Transfer Pump', category: 'Water Pump', blockCode: 'D', location: 'Block D Terrace Room', manufacturer: 'Kirloskar', model: 'KDS-535+', serial: 'KR-WP-209', install: '2022-05-12', warranty: '2025-05-12', vendor: plumbV, amcExpiry: '2027-02-28', status: 'Operational' },
    { name: 'Fire Hydrant Jockey Pump', category: 'Water Pump', blockCode: 'Common', location: 'Fire Pump Room', manufacturer: 'Crompton', model: 'CG-FJ-15HP', serial: 'CR-FJ-011', install: '2022-04-20', warranty: '2025-04-20', vendor: fireV, amcExpiry: '2026-12-10', status: 'Operational' },
    // 4 Fire Extinguishers
    { name: 'ABC Fire Extinguisher Bank — Block A', category: 'Fire Extinguisher', blockCode: 'A', location: 'Block A Floors 1–5 Risers', manufacturer: 'Ceasefire', model: 'CF-ABC-6KG', serial: 'CF-A-01-10', install: '2024-06-01', warranty: '2027-06-01', vendor: fireV, amcExpiry: '2026-12-10', status: 'Operational' },
    { name: 'CO2 Extinguisher Bank — Electrical Room', category: 'Fire Extinguisher', blockCode: 'Common', location: 'Main LT Panel Room', manufacturer: 'Kanex', model: 'KX-CO2-4.5', serial: 'KX-LT-04', install: '2024-06-01', warranty: '2027-06-01', vendor: fireV, amcExpiry: '2026-12-10', status: 'Operational' },
    { name: 'ABC Fire Extinguisher Bank — Block C', category: 'Fire Extinguisher', blockCode: 'C', location: 'Block C Floors 1–5 Risers', manufacturer: 'Ceasefire', model: 'CF-ABC-6KG', serial: 'CF-C-01-10', install: '2024-06-01', warranty: '2027-06-01', vendor: fireV, amcExpiry: '2026-12-10', status: 'Operational' },
    { name: 'Foam Trolley Extinguisher 50L', category: 'Fire Extinguisher', blockCode: 'Common', location: 'DG Yard & Basement Entry', manufacturer: 'Kanex', model: 'KX-MF-50L', serial: 'KX-DG-02', install: '2024-06-01', warranty: '2027-06-01', vendor: fireV, amcExpiry: '2026-12-10', status: 'Needs Inspection' },
    // 2 Fire Alarms
    { name: 'Addressable Fire Alarm Panel Master', category: 'Fire Alarm', blockCode: 'Common', location: 'Security Control Room', manufacturer: 'Honeywell Morley', model: 'DXc4 Loop', serial: 'HW-FA-701', install: '2022-04-18', warranty: '2026-04-18', vendor: fireV, amcExpiry: '2026-12-10', status: 'Operational' },
    { name: 'Basement Smoke Detector Zone B', category: 'Fire Alarm', blockCode: 'B', location: 'Basement Parking Zone B', manufacturer: 'Honeywell', model: 'ECO1003', serial: 'HW-SD-218', install: '2022-04-18', warranty: '2026-04-18', vendor: fireV, amcExpiry: '2026-12-10', status: 'Operational' },
    // 3 Electrical Panels
    { name: 'Main LT Distribution Panel 800A', category: 'Electrical Panel', blockCode: 'Common', location: 'Main Electrical Substation', manufacturer: 'Schneider Electric', model: 'PrismaSeT P', serial: 'SE-LT-800A', install: '2022-03-01', warranty: '2027-03-01', vendor: elecV, amcExpiry: '2027-01-15', status: 'Operational' },
    { name: 'APFC Capacitor Bank Panel', category: 'Electrical Panel', blockCode: 'Common', location: 'Substation Bay 2', manufacturer: 'L&T Electrical', model: 'APFC-150KVAR', serial: 'LT-APFC-150', install: '2022-03-01', warranty: '2027-03-01', vendor: elecV, amcExpiry: '2027-01-15', status: 'Operational' },
    { name: 'EV Charging Feeder Panel', category: 'Electrical Panel', blockCode: 'D', location: 'Basement EV Bay D', manufacturer: 'ABB India', model: 'MNS-EV-200', serial: 'ABB-EV-019', install: '2024-09-12', warranty: '2027-09-12', vendor: elecV, amcExpiry: '2027-01-15', status: 'Operational' },
    // 2 STP
    { name: 'MBBR Sewage Treatment Plant 120 KLD', category: 'STP', blockCode: 'Common', location: 'South Service Yard', manufacturer: 'Thermax Enviro', model: 'TX-MBBR-120', serial: 'TX-STP-120', install: '2022-05-01', warranty: '2025-05-01', vendor: civilV, amcExpiry: '2026-11-15', status: 'Under Maintenance' },
    { name: 'STP Air Blower Twin Unit', category: 'STP', blockCode: 'Common', location: 'STP Mechanical Room', manufacturer: 'Everest Blowers', model: 'EB-90-Twin', serial: 'EB-STP-02', install: '2022-05-01', warranty: '2025-05-01', vendor: civilV, amcExpiry: '2026-11-15', status: 'Operational' },
    // 1 Water Treatment Plant
    { name: 'Central Softener & RO Water Treatment Plant', category: 'Water Treatment Plant', blockCode: 'Common', location: 'Utility Block Ground', manufacturer: 'Ion Exchange', model: 'INDION-WTP-80', serial: 'IE-WTP-080', install: '2022-05-05', warranty: '2025-05-05', vendor: plumbV, amcExpiry: '2027-02-28', status: 'Operational' },
  ];

  return assetSpecs.map((spec, i) => ({
    id: `ast-ec-${String(i + 1).padStart(2, '0')}`,
    societyId: S1,
    assetCode: `EC-AST-${String(i + 1).padStart(3, '0')}`,
    name: spec.name,
    category: spec.category,
    blockCode: spec.blockCode,
    location: spec.location,
    manufacturer: spec.manufacturer,
    model: spec.model,
    serialNumber: spec.serial,
    installationDate: spec.install,
    warrantyExpiry: spec.warranty,
    amcVendorId: spec.vendor.id,
    amcVendorName: spec.vendor.name,
    amcExpiry: spec.amcExpiry,
    status: spec.status,
    documents: [
      `${spec.serial}_Installation_Certificate.pdf`,
      `${spec.category.replace(/\s+/g, '_')}_OEM_Manual.pdf`,
      `AMC_Schedule_2026.pdf`,
    ],
    maintenanceHistory: [
      {
        id: `amh-${i}-1`,
        date: '2026-10-14',
        type: 'Preventive',
        performedBy: spec.vendor.name,
        summary: `Routine ${spec.category.toLowerCase()} calibration, lubrication & safety check completed.`,
        cost: i % 3 === 0 ? 4500 : 0,
      },
      {
        id: `amh-${i}-2`,
        date: '2026-07-19',
        type: 'Inspection',
        performedBy: 'Facility Engineering Team',
        summary: 'Quarterly performance verification logged with nominal readings.',
        cost: 0,
      },
    ],
    createdAt: `${spec.install}T09:00:00Z`,
    updatedAt: '2026-11-12T10:00:00Z',
  }));
}

export function createInitialSeedData(): HousingPilotState {
  const emerald = buildEmeraldBlocksAndFlats();
  const veridian = buildVeridianBlocksAndFlats();

  const societies: Society[] = [
    {
      id: S1,
      name: 'Emerald Crest Residency',
      registrationNumber: 'MH/PUNE/HSG/2022/08419',
      address: 'Plot 14, Baner-Pashan Link Road, Baner',
      city: 'Pune',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '411045',
      numberOfBlocks: 5,
      totalFlats: 100,
      contactPerson: 'Rajeshwari Kulkarni (Society Admin)',
      contactEmail: 'admin@emeraldcrest-demo.in',
      contactPhone: '+91 20 2729 4400',
      emergencyHelpline: '+91 20 2729 4499',
      billingCycleDay: 1,
      defaultLateFeePercent: 1.5,
      planTier: 'Enterprise',
      status: 'Active',
      createdAt: '2022-04-01T08:00:00Z',
      updatedAt: '2026-11-20T09:30:00Z',
    },
    {
      id: S2,
      name: 'Veridian Enclave',
      registrationNumber: 'KA/BLR/APT/2023/11904',
      address: 'Survey 88, ITPL Main Road, Whitefield',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560066',
      numberOfBlocks: 3,
      totalFlats: 36,
      contactPerson: 'Nikhil Rao (Estate Manager)',
      contactEmail: 'office@veridianenclave-demo.in',
      contactPhone: '+91 80 4122 7800',
      emergencyHelpline: '+91 80 4122 7899',
      billingCycleDay: 5,
      defaultLateFeePercent: 2.0,
      planTier: 'Growth',
      status: 'Active',
      createdAt: '2023-08-01T08:00:00Z',
      updatedAt: '2026-11-18T11:00:00Z',
    },
  ];

  // 10 Vendors for Emerald Crest + 2 for Veridian
  const vendorsEmerald: Vendor[] = [
    {
      id: 'vnd-ec-01', societyId: S1, vendorCode: 'VND-001', name: 'Apex Vertical Lift Services Pvt Ltd',
      category: 'Lift Maintenance', contactPerson: 'Prashant Deshpande', phone: '+91 98230 10111',
      email: 'support@apexlifts-demo.in', address: 'Hinjewadi Phase 1, Pune', gstNumber: '27AAECA4912K1Z5',
      contractStartDate: '2026-04-01', contractEndDate: '2027-03-31', contractValue: 480000, status: 'Active',
      slaRating: 4.7, tasksCompleted: 26, tasksTotal: 28, createdAt: '2024-04-01T09:00:00Z', updatedAt: '2026-11-15T09:00:00Z',
    },
    {
      id: 'vnd-ec-02', societyId: S1, vendorCode: 'VND-002', name: 'NetWatch Surveillance & CCTV Systems',
      category: 'CCTV AMC', contactPerson: 'Suhas Patwardhan', phone: '+91 98230 20222',
      email: 'amc@netwatch-demo.in', address: 'Kothrud Industrial Estate, Pune', gstNumber: '27AABCN8821M1Z2',
      contractStartDate: '2025-12-21', contractEndDate: '2026-12-20', contractValue: 168000, status: 'Expiring Soon',
      slaRating: 4.3, tasksCompleted: 18, tasksTotal: 21, createdAt: '2024-12-21T09:00:00Z', updatedAt: '2026-11-10T09:00:00Z',
    },
    {
      id: 'vnd-ec-03', societyId: S1, vendorCode: 'VND-003', name: 'Sentinel Shield Security Force',
      category: 'Security Agency', contactPerson: 'Col. (Retd.) Ajit Bhosale', phone: '+91 98230 30333',
      email: 'ops@sentinelshield-demo.in', address: 'Shivajinagar, Pune', gstNumber: '27AAICS7729P1Z8',
      contractStartDate: '2026-01-01', contractEndDate: '2026-12-31', contractValue: 1620000, status: 'Expiring Soon',
      slaRating: 4.8, tasksCompleted: 45, tasksTotal: 46, createdAt: '2024-01-01T09:00:00Z', updatedAt: '2026-11-20T09:00:00Z',
    },
    {
      id: 'vnd-ec-04', societyId: S1, vendorCode: 'VND-004', name: 'EcoGuard Pest Management Solutions',
      category: 'Pest Control', contactPerson: 'Deepali Chavan', phone: '+91 98230 40444',
      email: 'schedule@ecoguard-demo.in', address: 'Wakad Road, Pune', gstNumber: '27AAECE3310D1Z1',
      contractStartDate: '2026-04-01', contractEndDate: '2027-03-31', contractValue: 144000, status: 'Active',
      slaRating: 4.5, tasksCompleted: 14, tasksTotal: 15, createdAt: '2024-04-01T09:00:00Z', updatedAt: '2026-11-05T09:00:00Z',
    },
    {
      id: 'vnd-ec-05', societyId: S1, vendorCode: 'VND-005', name: 'SparkleCrew Integrated Housekeeping',
      category: 'Housekeeping', contactPerson: 'Mangesh Thorat', phone: '+91 98230 50555',
      email: 'ops@sparklecrew-demo.in', address: 'Aundh, Pune', gstNumber: '27AADCS9921H1Z9',
      contractStartDate: '2026-04-01', contractEndDate: '2027-03-31', contractValue: 1260000, status: 'Active',
      slaRating: 4.4, tasksCompleted: 52, tasksTotal: 56, createdAt: '2024-04-01T09:00:00Z', updatedAt: '2026-11-18T09:00:00Z',
    },
    {
      id: 'vnd-ec-06', societyId: S1, vendorCode: 'VND-006', name: 'VoltGrid Electrical & DG Engineers',
      category: 'Electrical', contactPerson: 'Hemant Gadgil', phone: '+91 98230 60666',
      email: 'service@voltgrid-demo.in', address: 'Bhosari MIDC, Pune', gstNumber: '27AABCV5512L1Z4',
      contractStartDate: '2026-01-16', contractEndDate: '2027-01-15', contractValue: 312000, status: 'Expiring Soon',
      slaRating: 4.6, tasksCompleted: 22, tasksTotal: 24, createdAt: '2024-01-16T09:00:00Z', updatedAt: '2026-11-12T09:00:00Z',
    },
    {
      id: 'vnd-ec-07', societyId: S1, vendorCode: 'VND-007', name: 'HydroFlow Plumbing & Pump Tech',
      category: 'Plumbing', contactPerson: 'Nitin Raut', phone: '+91 98230 70777',
      email: 'care@hydroflow-demo.in', address: 'Pashan, Pune', gstNumber: '27AAACH6104Q1Z7',
      contractStartDate: '2026-03-01', contractEndDate: '2027-02-28', contractValue: 228000, status: 'Active',
      slaRating: 4.2, tasksCompleted: 19, tasksTotal: 23, createdAt: '2024-03-01T09:00:00Z', updatedAt: '2026-11-16T09:00:00Z',
    },
    {
      id: 'vnd-ec-08', societyId: S1, vendorCode: 'VND-008', name: 'RedAlert Fire & Life Safety Systems',
      category: 'Fire Safety', contactPerson: 'Sameer Gokhale', phone: '+91 98230 80888',
      email: 'compliance@redalertfire-demo.in', address: 'Balewadi High Street, Pune', gstNumber: '27AABCR4201F1Z3',
      contractStartDate: '2025-12-11', contractEndDate: '2026-12-10', contractValue: 185000, status: 'Expiring Soon',
      slaRating: 4.9, tasksCompleted: 16, tasksTotal: 16, createdAt: '2024-12-11T09:00:00Z', updatedAt: '2026-11-08T09:00:00Z',
    },
    {
      id: 'vnd-ec-09', societyId: S1, vendorCode: 'VND-009', name: 'Sahyadri Civil & STP Infra Services',
      category: 'Civil Maintenance', contactPerson: 'Vinayak Kale', phone: '+91 98230 90999',
      email: 'projects@sahyadricivil-demo.in', address: 'Bavdhan, Pune', gstNumber: '27AAECS7123C1Z6',
      contractStartDate: '2025-11-16', contractEndDate: '2026-11-15', contractValue: 390000, status: 'Inactive',
      slaRating: 3.9, tasksCompleted: 15, tasksTotal: 20, createdAt: '2024-11-16T09:00:00Z', updatedAt: '2026-11-16T09:00:00Z',
    },
    {
      id: 'vnd-ec-10', societyId: S1, vendorCode: 'VND-010', name: 'GreenScape Horticulture & Pool Care',
      category: 'Housekeeping', contactPerson: 'Anjali Kulkarni', phone: '+91 98230 95110',
      email: 'hello@greenscape-demo.in', address: 'Baner Road, Pune', gstNumber: '27AAACG2891N1Z0',
      contractStartDate: '2026-04-01', contractEndDate: '2027-03-31', contractValue: 264000, status: 'Active',
      slaRating: 4.6, tasksCompleted: 24, tasksTotal: 25, createdAt: '2025-04-01T09:00:00Z', updatedAt: '2026-11-19T09:00:00Z',
    },
  ];

  const vendorsVeridian: Vendor[] = [
    {
      id: 'vnd-ve-01', societyId: S2, vendorCode: 'VE-VND-01', name: 'Deccan Otis Lift Care',
      category: 'Lift Maintenance', contactPerson: 'Raghavendra Murthy', phone: '+91 99001 11223',
      email: 'service@deccanlifts-demo.in', address: 'Whitefield, Bengaluru', gstNumber: '29AABCD1234F1Z2',
      contractStartDate: '2026-04-01', contractEndDate: '2027-03-31', contractValue: 320000, status: 'Active',
      slaRating: 4.8, tasksCompleted: 14, tasksTotal: 15, createdAt: '2024-04-01T09:00:00Z', updatedAt: '2026-11-01T09:00:00Z',
    },
    {
      id: 'vnd-ve-02', societyId: S2, vendorCode: 'VE-VND-02', name: 'Kaveri Integrated Security',
      category: 'Security Agency', contactPerson: 'Srinivas Shetty', phone: '+91 99001 44556',
      email: 'ops@kaverisecurity-demo.in', address: 'Marathahalli, Bengaluru', gstNumber: '29AABCK5678G1Z9',
      contractStartDate: '2026-01-01', contractEndDate: '2026-12-31', contractValue: 960000, status: 'Expiring Soon',
      slaRating: 4.5, tasksCompleted: 28, tasksTotal: 30, createdAt: '2024-01-01T09:00:00Z', updatedAt: '2026-11-01T09:00:00Z',
    },
  ];

  const vendors = [...vendorsEmerald, ...vendorsVeridian];

  const assetsEmerald = buildEmeraldAssets(vendorsEmerald);
  const assetsVeridian: Asset[] = [
    {
      id: 'ast-ve-01', societyId: S2, assetCode: 'VE-AST-001', name: 'Tower 1 High-Speed Lift',
      category: 'Lift', blockCode: 'T1', location: 'Tower 1 Lobby', manufacturer: 'Otis', model: 'Gen2 Prime',
      serialNumber: 'OT-VE-101', installationDate: '2023-07-10', warrantyExpiry: '2026-07-10',
      amcVendorId: 'vnd-ve-01', amcVendorName: 'Deccan Otis Lift Care', amcExpiry: '2027-03-31',
      status: 'Operational', documents: ['Otis_Commissioning.pdf'],
      maintenanceHistory: [{ id: 'amh-ve-1', date: '2026-10-20', type: 'Preventive', performedBy: 'Deccan Otis Lift Care', summary: 'Monthly safety check completed.', cost: 0 }],
      createdAt: '2023-07-10T09:00:00Z', updatedAt: '2026-10-20T09:00:00Z',
    },
    {
      id: 'ast-ve-02', societyId: S2, assetCode: 'VE-AST-002', name: '160 kVA Cummins DG',
      category: 'Generator', blockCode: 'Common', location: 'Utility Zone', manufacturer: 'Cummins', model: 'C160',
      serialNumber: 'CM-VE-202', installationDate: '2023-07-15', warrantyExpiry: '2026-07-15',
      status: 'Operational', documents: ['DG_Manual.pdf'], maintenanceHistory: [],
      createdAt: '2023-07-15T09:00:00Z', updatedAt: '2026-10-20T09:00:00Z',
    },
  ];

  // 15 Complaints for Emerald Crest + 2 for Veridian
  const complaintsEmerald: Complaint[] = [
    {
      id: 'cmp-ec-01', societyId: S1, complaintCode: 'CMP-2026-101', flatNumber: 'B-203', residentName: 'Ananya Iyer',
      category: 'Lift', priority: 'Urgent', title: 'Block B Service Lift jerking between Floor 2 and 3',
      description: 'Lift B-2 produces metallic vibration and stalls briefly before opening doors on Floor 2.',
      attachmentName: 'lift_b2_audio_clip.mp4', assignedStaff: 'Vikramaditya Naik (Facility Mgr)',
      assignedVendorId: 'vnd-ec-01', assignedVendorName: 'Apex Vertical Lift Services Pvt Ltd',
      dueDate: '2026-11-24', status: 'In Progress',
      comments: [
        { id: 'c1', authorName: 'Vikramaditya Naik', authorRole: 'Facility Manager', message: 'Lift isolated for safety. KONE-certified technician dispatched with guide shoe kit.', timestamp: '2026-11-24 11:30' },
      ],
      history: [
        { id: 'h1', action: 'Complaint logged by resident', performedBy: 'Ananya Iyer', timestamp: '2026-11-23 09:15' },
        { id: 'h2', action: 'Assigned to Apex Vertical Lift Services Pvt Ltd', performedBy: 'Vikramaditya Naik', timestamp: '2026-11-23 10:05' },
        { id: 'h3', action: 'Status changed to In Progress', performedBy: 'Prashant Deshpande', timestamp: '2026-11-24 11:30' },
      ],
      createdAt: '2026-11-23T09:15:00Z', updatedAt: '2026-11-24T11:30:00Z',
    },
    {
      id: 'cmp-ec-02', societyId: S1, complaintCode: 'CMP-2026-102', flatNumber: 'A-101', residentName: 'Rohan Deshmukh',
      category: 'Plumbing', priority: 'High', title: 'Low domestic water pressure during morning peak hours',
      description: 'Water pressure drops noticeably between 7:00 AM and 8:30 AM across Block A lower floors.',
      assignedStaff: 'Mahesh Sawant', assignedVendorId: 'vnd-ec-07', assignedVendorName: 'HydroFlow Plumbing & Pump Tech',
      dueDate: '2026-11-27', status: 'Assigned',
      comments: [
        { id: 'c2', authorName: 'Rohan Deshmukh', authorRole: 'Resident / Flat Owner', message: 'Happening for the past 3 mornings.', timestamp: '2026-11-25 08:20' },
      ],
      history: [
        { id: 'h4', action: 'Complaint logged', performedBy: 'Rohan Deshmukh', timestamp: '2026-11-25 08:20' },
        { id: 'h5', action: 'Assigned to HydroFlow Plumbing & Pump Tech', performedBy: 'Vikramaditya Naik', timestamp: '2026-11-25 09:40' },
      ],
      createdAt: '2026-11-25T08:20:00Z', updatedAt: '2026-11-25T09:40:00Z',
    },
    {
      id: 'cmp-ec-03', societyId: S1, complaintCode: 'CMP-2026-103', flatNumber: 'C-402', residentName: 'Siddharth Joshi',
      category: 'Electrical', priority: 'High', title: 'Corridor motion sensor lights flickering on Floor 4',
      description: 'Three LED corridor fixtures outside C-401 to C-404 flicker continuously after 7 PM.',
      assignedStaff: 'Prakash Jadhav', assignedVendorId: 'vnd-ec-06', assignedVendorName: 'VoltGrid Electrical & DG Engineers',
      dueDate: '2026-11-22', status: 'Assigned',
      comments: [],
      history: [{ id: 'h6', action: 'Complaint logged', performedBy: 'Siddharth Joshi', timestamp: '2026-11-20 19:45' }],
      createdAt: '2026-11-20T19:45:00Z', updatedAt: '2026-11-21T10:00:00Z',
    },
    {
      id: 'cmp-ec-04', societyId: S1, complaintCode: 'CMP-2026-104', flatNumber: 'D-301', residentName: 'Meera Nair',
      category: 'CCTV', priority: 'Medium', title: 'Clubhouse Pool Deck PTZ camera feed offline',
      description: 'Security monitor shows blank feed for Camera #07 covering northern pool deck.',
      assignedStaff: 'Subhash Pawar (Security Sup)', assignedVendorId: 'vnd-ec-02', assignedVendorName: 'NetWatch Surveillance & CCTV Systems',
      dueDate: '2026-11-25', status: 'On Hold',
      comments: [{ id: 'c4', authorName: 'Suhas Patwardhan', authorRole: 'Vendor', message: 'Awaiting PoE injector replacement from OEM warehouse.', timestamp: '2026-11-24 16:00' }],
      history: [{ id: 'h7', action: 'Put On Hold pending spare part', performedBy: 'Vikramaditya Naik', timestamp: '2026-11-24 16:10' }],
      createdAt: '2026-11-21T14:10:00Z', updatedAt: '2026-11-24T16:10:00Z',
    },
    {
      id: 'cmp-ec-05', societyId: S1, complaintCode: 'CMP-2026-105', flatNumber: 'E-104', residentName: 'Karan Malhotra',
      category: 'Parking', priority: 'Medium', title: 'Unauthorized visitor vehicle parked in slot PE-04',
      description: 'White sedan parked in reserved EV slot since morning without gate pass.',
      assignedStaff: 'Subhash Pawar', dueDate: '2026-11-26', status: 'Resolved',
      resolutionRemarks: 'Security traced vehicle to Flat E-202 guest and relocated car to Visitor Bay.',
      comments: [], history: [{ id: 'h8', action: 'Resolved by Security Patrol', performedBy: 'Subhash Pawar', timestamp: '2026-11-26 10:15' }],
      createdAt: '2026-11-26T08:40:00Z', updatedAt: '2026-11-26T10:15:00Z',
    },
    {
      id: 'cmp-ec-06', societyId: S1, complaintCode: 'CMP-2026-106', flatNumber: 'A-502', residentName: 'Priya Mehta',
      category: 'Civil Maintenance', priority: 'High', title: 'Hairline seepage near terrace parapet above A-502',
      description: 'Damp patch noticed on master bedroom ceiling corner after recent evening shower.',
      attachmentName: 'a502_ceiling_seepage.jpg', assignedStaff: 'Vikramaditya Naik',
      assignedVendorId: 'vnd-ec-09', assignedVendorName: 'Sahyadri Civil & STP Infra Services',
      dueDate: '2026-11-21', status: 'In Progress',
      comments: [{ id: 'c6', authorName: 'Vikramaditya Naik', authorRole: 'Facility Manager', message: 'Waterproofing chemical grouting scheduled after moisture reading drops.', timestamp: '2026-11-22 15:00' }],
      history: [{ id: 'h9', action: 'Inspection completed by Civil Engineer', performedBy: 'Vinayak Kale', timestamp: '2026-11-22 15:00' }],
      createdAt: '2026-11-18T11:30:00Z', updatedAt: '2026-11-22T15:00:00Z',
    },
    {
      id: 'cmp-ec-07', societyId: S1, complaintCode: 'CMP-2026-107', flatNumber: 'B-102', residentName: 'Deepak Verma',
      category: 'Pest Control', priority: 'Medium', title: 'Mosquito fogging requested around Block B garden drain',
      description: 'Increased mosquito activity near ground floor storm drain grille.',
      assignedStaff: 'Mahesh Sawant', assignedVendorId: 'vnd-ec-04', assignedVendorName: 'EcoGuard Pest Management Solutions',
      dueDate: '2026-11-28', status: 'New', comments: [],
      history: [{ id: 'h10', action: 'Complaint logged', performedBy: 'Deepak Verma', timestamp: '2026-11-25 18:10' }],
      createdAt: '2026-11-25T18:10:00Z', updatedAt: '2026-11-25T18:10:00Z',
    },
    {
      id: 'cmp-ec-08', societyId: S1, complaintCode: 'CMP-2026-108', flatNumber: 'C-201', residentName: 'Shruti Kulkarni',
      category: 'Housekeeping', priority: 'Low', title: 'Wet garbage collection delayed on Floor 2',
      description: 'Morning door-to-door segregated waste pickup arrived at 10:30 AM instead of 8:30 AM.',
      assignedStaff: 'Mangesh Thorat', assignedVendorId: 'vnd-ec-05', assignedVendorName: 'SparkleCrew Integrated Housekeeping',
      dueDate: '2026-11-20', status: 'Closed',
      resolutionRemarks: 'Extra housekeeping trolley assigned to Block C morning shift.',
      comments: [], history: [{ id: 'h11', action: 'Closed after resident confirmation', performedBy: 'Rajeshwari Kulkarni', timestamp: '2026-11-20 14:00' }],
      createdAt: '2026-11-19T10:45:00Z', updatedAt: '2026-11-20T14:00:00Z',
    },
    {
      id: 'cmp-ec-09', societyId: S1, complaintCode: 'CMP-2026-109', flatNumber: 'D-404', residentName: 'Arjun Chatterjee',
      category: 'Security', priority: 'High', title: 'Intercom handset not ringing from Main Gate',
      description: 'Visitor calls from Main Gate are not reaching Flat D-404 intercom extension 4404.',
      assignedStaff: 'Subhash Pawar', assignedVendorId: 'vnd-ec-02', assignedVendorName: 'NetWatch Surveillance & CCTV Systems',
      dueDate: '2026-11-27', status: 'Assigned', comments: [],
      history: [{ id: 'h12', action: 'Assigned to NetWatch technician', performedBy: 'Vikramaditya Naik', timestamp: '2026-11-25 13:20' }],
      createdAt: '2026-11-25T12:00:00Z', updatedAt: '2026-11-25T13:20:00Z',
    },
    {
      id: 'cmp-ec-10', societyId: S1, complaintCode: 'CMP-2026-110', flatNumber: 'E-303', residentName: 'Kavita Reddy',
      category: 'Plumbing', priority: 'Medium', title: 'STP odor noticeable near South Jogging Track',
      description: 'Mild sewage odor detected near E-Block southern walkway around 6 PM.',
      assignedStaff: 'Vikramaditya Naik', assignedVendorId: 'vnd-ec-09', assignedVendorName: 'Sahyadri Civil & STP Infra Services',
      dueDate: '2026-11-26', status: 'In Progress', comments: [],
      history: [{ id: 'h13', action: 'Aeration blower dosing adjustment initiated', performedBy: 'Vikramaditya Naik', timestamp: '2026-11-25 17:40' }],
      createdAt: '2026-11-24T18:30:00Z', updatedAt: '2026-11-25T17:40:00Z',
    },
    {
      id: 'cmp-ec-11', societyId: S1, complaintCode: 'CMP-2026-111', flatNumber: 'A-204', residentName: 'Nikhil Bhatia',
      category: 'Electrical', priority: 'Medium', title: 'EV charging bay meter breaker tripping',
      description: 'Dedicated 16A socket in Basement EV bay trips after 20 minutes of charging.',
      assignedStaff: 'Mahesh Sawant', assignedVendorId: 'vnd-ec-06', assignedVendorName: 'VoltGrid Electrical & DG Engineers',
      dueDate: '2026-11-28', status: 'New', comments: [],
      history: [{ id: 'h14', action: 'Complaint logged', performedBy: 'Nikhil Bhatia', timestamp: '2026-11-26 07:50' }],
      createdAt: '2026-11-26T07:50:00Z', updatedAt: '2026-11-26T07:50:00Z',
    },
    {
      id: 'cmp-ec-12', societyId: S1, complaintCode: 'CMP-2026-112', flatNumber: 'B-401', residentName: 'Sunita Kapoor',
      category: 'Housekeeping', priority: 'Low', title: 'Staircase landing glass door needs deep cleaning',
      description: 'Dust marks on Block B Floor 4 fire exit glass pane.',
      assignedStaff: 'Mangesh Thorat', assignedVendorId: 'vnd-ec-05', assignedVendorName: 'SparkleCrew Integrated Housekeeping',
      dueDate: '2026-11-18', status: 'Resolved', resolutionRemarks: 'Cleaned and sanitized on 18 Nov.',
      comments: [], history: [{ id: 'h15', action: 'Resolved', performedBy: 'Mangesh Thorat', timestamp: '2026-11-18 11:00' }],
      createdAt: '2026-11-17T09:10:00Z', updatedAt: '2026-11-18T11:00:00Z',
    },
    {
      id: 'cmp-ec-13', societyId: S1, complaintCode: 'CMP-2026-113', flatNumber: 'C-103', residentName: 'Varun Shetty',
      category: 'Other', priority: 'Low', title: 'Children play area swing chain squeaking',
      description: 'Needs grease lubrication and bolt tightening on central park swing #2.',
      assignedStaff: 'Prakash Jadhav', dueDate: '2026-11-29', status: 'Assigned',
      comments: [], history: [{ id: 'h16', action: 'Assigned to in-house technician', performedBy: 'Vikramaditya Naik', timestamp: '2026-11-25 15:00' }],
      createdAt: '2026-11-25T14:20:00Z', updatedAt: '2026-11-25T15:00:00Z',
    },
    {
      id: 'cmp-ec-14', societyId: S1, complaintCode: 'CMP-2026-114', flatNumber: 'D-202', residentName: 'Pooja Agarwal',
      category: 'Lift', priority: 'Medium', title: 'Lift D-1 cabin fan switch unresponsive',
      description: 'Exhaust fan button inside Lift D-1 stays dim and fan does not start.',
      assignedStaff: 'Prakash Jadhav', assignedVendorId: 'vnd-ec-01', assignedVendorName: 'Apex Vertical Lift Services Pvt Ltd',
      dueDate: '2026-11-19', status: 'Closed', resolutionRemarks: 'Push button module replaced under AMC.',
      comments: [], history: [{ id: 'h17', action: 'Closed', performedBy: 'Vikramaditya Naik', timestamp: '2026-11-19 16:40' }],
      createdAt: '2026-11-17T17:10:00Z', updatedAt: '2026-11-19T16:40:00Z',
    },
    {
      id: 'cmp-ec-15', societyId: S1, complaintCode: 'CMP-2026-115', flatNumber: 'E-501', residentName: 'Amit Srivastava',
      category: 'Plumbing', priority: 'High', title: 'Overhead tank float valve overflow on Block E',
      description: 'Brief water overflow spotted from Block E rooftop vent pipe around noon.',
      assignedStaff: 'Sandeep More', assignedVendorId: 'vnd-ec-07', assignedVendorName: 'HydroFlow Plumbing & Pump Tech',
      dueDate: '2026-11-26', status: 'Resolved', resolutionRemarks: 'Automatic level sensor calibrated and float valve replaced.',
      comments: [], history: [{ id: 'h18', action: 'Resolved by HydroFlow team', performedBy: 'Nitin Raut', timestamp: '2026-11-26 09:30' }],
      createdAt: '2026-11-25T12:35:00Z', updatedAt: '2026-11-26T09:30:00Z',
    },
  ];

  const complaintsVeridian: Complaint[] = [
    {
      id: 'cmp-ve-01', societyId: S2, complaintCode: 'VE-CMP-001', flatNumber: 'T1-202', residentName: 'Rohan Nair',
      category: 'Electrical', priority: 'Medium', title: 'Basement Bay B1 tube light out',
      description: 'Parking bay overhead LED fixture not working.',
      assignedStaff: 'Karthik Gowda', dueDate: '2026-11-28', status: 'Assigned',
      comments: [], history: [{ id: 'hv1', action: 'Logged', performedBy: 'Rohan Nair', timestamp: '2026-11-25 10:00' }],
      createdAt: '2026-11-25T10:00:00Z', updatedAt: '2026-11-25T11:00:00Z',
    },
  ];

  // Work Orders
  const workOrders: WorkOrder[] = [
    {
      id: 'wo-ec-01', societyId: S1, workOrderCode: 'WO-2026-041', vendorId: 'vnd-ec-01',
      vendorName: 'Apex Vertical Lift Services Pvt Ltd', title: 'Replace Guide Shoes & Re-align Lift B-2 Rails',
      category: 'Lift Maintenance', location: 'Block B Service Lift', priority: 'Urgent',
      scheduledDate: '2026-11-26', estimatedCost: 14500, status: 'In Progress', linkedComplaintCode: 'CMP-2026-101',
      createdAt: '2026-11-24T09:00:00Z', updatedAt: '2026-11-25T14:00:00Z',
    },
    {
      id: 'wo-ec-02', societyId: S1, workOrderCode: 'WO-2026-042', vendorId: 'vnd-ec-07',
      vendorName: 'HydroFlow Plumbing & Pump Tech', title: 'VFD Pressure Calibration — Booster Pump Set A-B',
      category: 'Plumbing', location: 'Underground Pump Room 1', priority: 'High',
      scheduledDate: '2026-11-27', estimatedCost: 6800, status: 'Pending', linkedComplaintCode: 'CMP-2026-102',
      createdAt: '2026-11-25T10:00:00Z', updatedAt: '2026-11-25T10:00:00Z',
    },
    {
      id: 'wo-ec-03', societyId: S1, workOrderCode: 'WO-2026-043', vendorId: 'vnd-ec-06',
      vendorName: 'VoltGrid Electrical & DG Engineers', title: 'DG 160 kVA Coolant Flush & Load Bank Test',
      category: 'Electrical', location: 'Utility Yard West', priority: 'Medium',
      scheduledDate: '2026-11-28', estimatedCost: 18200, status: 'Pending',
      createdAt: '2026-11-23T11:00:00Z', updatedAt: '2026-11-23T11:00:00Z',
    },
    {
      id: 'wo-ec-04', societyId: S1, workOrderCode: 'WO-2026-044', vendorId: 'vnd-ec-08',
      vendorName: 'RedAlert Fire & Life Safety Systems', title: 'Half-Yearly Fire Hydrant Pressure & Hose Reel Audit',
      category: 'Fire Safety', location: 'All 5 Blocks & Fire Pump Room', priority: 'High',
      scheduledDate: '2026-11-29', estimatedCost: 22000, status: 'Pending',
      createdAt: '2026-11-22T09:00:00Z', updatedAt: '2026-11-22T09:00:00Z',
    },
    {
      id: 'wo-ec-05', societyId: S1, workOrderCode: 'WO-2026-045', vendorId: 'vnd-ec-02',
      vendorName: 'NetWatch Surveillance & CCTV Systems', title: 'Replace PoE Injector for Pool Deck PTZ Camera',
      category: 'CCTV AMC', location: 'Clubhouse North Perimeter', priority: 'Medium',
      scheduledDate: '2026-11-27', estimatedCost: 4200, status: 'Pending', linkedComplaintCode: 'CMP-2026-104',
      createdAt: '2026-11-24T16:30:00Z', updatedAt: '2026-11-24T16:30:00Z',
    },
    {
      id: 'wo-ec-06', societyId: S1, workOrderCode: 'WO-2026-046', vendorId: 'vnd-ec-04',
      vendorName: 'EcoGuard Pest Management Solutions', title: 'Anti-Larval & Thermal Fogging Drive — Courtyard',
      category: 'Pest Control', location: 'All Common Gardens & Drains', priority: 'Medium',
      scheduledDate: '2026-11-20', estimatedCost: 9500, status: 'Verified',
      createdAt: '2026-11-18T09:00:00Z', updatedAt: '2026-11-21T10:00:00Z',
    },
  ];

  // AMC Contracts
  const amcs: AmcContract[] = [
    {
      id: 'amc-ec-01', societyId: S1, contractCode: 'AMC-2026-LFT', vendorId: 'vnd-ec-01',
      vendorName: 'Apex Vertical Lift Services Pvt Ltd', serviceCategory: 'Lift Maintenance',
      coveredAssetsCount: 10, coverageScope: 'Comprehensive OEM parts + 24x7 entrapment rescue across 5 blocks',
      startDate: '2026-04-01', endDate: '2027-03-31', annualValue: 480000, paymentFrequency: 'Quarterly',
      slaResponseHours: 2, status: 'Active', createdAt: '2026-04-01T09:00:00Z', updatedAt: '2026-11-01T09:00:00Z',
    },
    {
      id: 'amc-ec-02', societyId: S1, contractCode: 'AMC-2025-CTV', vendorId: 'vnd-ec-02',
      vendorName: 'NetWatch Surveillance & CCTV Systems', serviceCategory: 'CCTV AMC',
      coveredAssetsCount: 48, coverageScope: '46 IP Cameras, 2 NVRs, Boom Barrier ANPR & Intercom Backbone',
      startDate: '2025-12-21', endDate: '2026-12-20', annualValue: 168000, paymentFrequency: 'Quarterly',
      slaResponseHours: 8, status: 'Expiring Soon', createdAt: '2025-12-21T09:00:00Z', updatedAt: '2026-11-15T09:00:00Z',
    },
    {
      id: 'amc-ec-03', societyId: S1, contractCode: 'AMC-2025-FIR', vendorId: 'vnd-ec-08',
      vendorName: 'RedAlert Fire & Life Safety Systems', serviceCategory: 'Fire Safety',
      coveredAssetsCount: 38, coverageScope: 'Fire Alarm Panels, Hydrant Pumps, Extinguisher Refills & Form-B Audit',
      startDate: '2025-12-11', endDate: '2026-12-10', annualValue: 185000, paymentFrequency: 'Semi-Annual',
      slaResponseHours: 4, status: 'Expiring Soon', createdAt: '2025-12-11T09:00:00Z', updatedAt: '2026-11-15T09:00:00Z',
    },
    {
      id: 'amc-ec-04', societyId: S1, contractCode: 'AMC-2026-ELC', vendorId: 'vnd-ec-06',
      vendorName: 'VoltGrid Electrical & DG Engineers', serviceCategory: 'Electrical',
      coveredAssetsCount: 5, coverageScope: '250 kVA & 160 kVA DG Sets, LT Panels, APFC & EV Feeder Servicing',
      startDate: '2026-01-16', endDate: '2027-01-15', annualValue: 312000, paymentFrequency: 'Quarterly',
      slaResponseHours: 4, status: 'Expiring Soon', createdAt: '2026-01-16T09:00:00Z', updatedAt: '2026-11-12T09:00:00Z',
    },
    {
      id: 'amc-ec-05', societyId: S1, contractCode: 'AMC-2026-PLM', vendorId: 'vnd-ec-07',
      vendorName: 'HydroFlow Plumbing & Pump Tech', serviceCategory: 'Plumbing',
      coveredAssetsCount: 6, coverageScope: 'Hydro-Pneumatic Booster Pumps, WTP Softener & Overhead Tank Automation',
      startDate: '2026-03-01', endDate: '2027-02-28', annualValue: 228000, paymentFrequency: 'Quarterly',
      slaResponseHours: 6, status: 'Active', createdAt: '2026-03-01T09:00:00Z', updatedAt: '2026-11-01T09:00:00Z',
    },
    {
      id: 'amc-ec-06', societyId: S1, contractCode: 'AMC-2025-STP', vendorId: 'vnd-ec-09',
      vendorName: 'Sahyadri Civil & STP Infra Services', serviceCategory: 'Civil Maintenance',
      coveredAssetsCount: 2, coverageScope: '120 KLD MBBR STP Plant, Blowers, Effluent Lab Testing & Desludging',
      startDate: '2025-11-16', endDate: '2026-11-15', annualValue: 390000, paymentFrequency: 'Monthly',
      slaResponseHours: 12, status: 'Expired', createdAt: '2025-11-16T09:00:00Z', updatedAt: '2026-11-16T09:00:00Z',
    },
    {
      id: 'amc-ec-07', societyId: S1, contractCode: 'AMC-2026-PST', vendorId: 'vnd-ec-04',
      vendorName: 'EcoGuard Pest Management Solutions', serviceCategory: 'Pest Control',
      coveredAssetsCount: 5, coverageScope: 'Common Area Gel Baiting, Rodent Stations, Anti-Termite & Fogging',
      startDate: '2026-04-01', endDate: '2027-03-31', annualValue: 144000, paymentFrequency: 'Monthly',
      slaResponseHours: 24, status: 'Active', createdAt: '2026-04-01T09:00:00Z', updatedAt: '2026-11-01T09:00:00Z',
    },
    {
      id: 'amc-ve-01', societyId: S2, contractCode: 'VE-AMC-LFT', vendorId: 'vnd-ve-01',
      vendorName: 'Deccan Otis Lift Care', serviceCategory: 'Lift Maintenance',
      coveredAssetsCount: 6, coverageScope: 'All 6 Tower Elevators',
      startDate: '2026-04-01', endDate: '2027-03-31', annualValue: 320000, paymentFrequency: 'Quarterly',
      slaResponseHours: 2, status: 'Active', createdAt: '2026-04-01T09:00:00Z', updatedAt: '2026-11-01T09:00:00Z',
    },
  ];

  // 10 Preventive Maintenance Schedules with sample checklists
  const preventiveMaintenances: PreventiveMaintenance[] = [
    {
      id: 'pm-ec-01', societyId: S1, scheduleCode: 'PM-2026-001',
      title: 'Monthly Passenger & Service Lift Safety Inspection',
      assetCategory: 'Lift', assetName: 'All 10 Block Elevators (A–E)', blockScope: 'Blocks A–E',
      frequency: 'Monthly', vendorId: 'vnd-ec-01', vendorName: 'Apex Vertical Lift Services Pvt Ltd',
      nextDueDate: '2026-11-28', lastCompletedDate: '2026-10-28', status: 'Scheduled', visitsLogged: 10,
      checklist: [
        { id: 'ck1', task: 'Inspect hoisting ropes, traction sheaves, and brake lining wear', completed: true },
        { id: 'ck2', task: 'Test ARD (Automatic Rescue Device) battery voltage and floor leveling', completed: true },
        { id: 'ck3', task: 'Verify door infrared light curtain sensitivity and intercom emergency call', completed: false },
        { id: 'ck4', task: 'Clean pit floor, check buffer oil levels and guide rail lubrication', completed: false },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-20T09:00:00Z',
    },
    {
      id: 'pm-ec-02', societyId: S1, scheduleCode: 'PM-2026-002',
      title: 'Monthly CCTV Camera Lens, NVR Storage & Retention Audit',
      assetCategory: 'CCTV Camera', assetName: '46 IP Cameras & Dual NVR Cluster', blockScope: 'Campus-wide',
      frequency: 'Monthly', vendorId: 'vnd-ec-02', vendorName: 'NetWatch Surveillance & CCTV Systems',
      nextDueDate: '2026-11-24', lastCompletedDate: '2026-10-24', status: 'Overdue', visitsLogged: 9,
      checklist: [
        { id: 'ck5', task: 'Verify 30-day continuous HDD recording retention on NVR-901 & NVR-902', completed: true },
        { id: 'ck6', task: 'Clean outdoor ANPR and gate camera lenses and weatherproof housings', completed: false },
        { id: 'ck7', task: 'Check night-vision IR illumination across basement ramps and blind spots', completed: false },
        { id: 'ck8', task: 'Sync NTP timestamps across all NVR channels', completed: false },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-25T09:00:00Z',
    },
    {
      id: 'pm-ec-03', societyId: S1, scheduleCode: 'PM-2026-003',
      title: 'Weekly Common Area Pest Control & Anti-Larval Spray',
      assetCategory: 'Pest Control', assetName: 'Basements, Garbage Rooms, Gardens & Shafts', blockScope: 'Blocks A–E',
      frequency: 'Weekly', vendorId: 'vnd-ec-04', vendorName: 'EcoGuard Pest Management Solutions',
      nextDueDate: '2026-11-27', lastCompletedDate: '2026-11-20', status: 'Scheduled', visitsLogged: 44,
      checklist: [
        { id: 'ck9', task: 'Apply organic larvicide in all storm water drains and sump covers', completed: true },
        { id: 'ck10', task: 'Replenish tamper-proof rodent bait stations in Basement Levels 1 & 2', completed: true },
        { id: 'ck11', task: 'Gel bait treatment in garbage chute rooms and electrical ducts', completed: false },
        { id: 'ck12', task: 'Evening thermal fogging around landscaped courtyard & perimeter wall', completed: false },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-20T09:00:00Z',
    },
    {
      id: 'pm-ec-04', societyId: S1, scheduleCode: 'PM-2026-004',
      title: 'Quarterly DG Set 250 kVA & 160 kVA B-Check Service',
      assetCategory: 'Generator', assetName: 'Kirloskar 250 kVA & Cummins 160 kVA', blockScope: 'Utility Yard',
      frequency: 'Quarterly', vendorId: 'vnd-ec-06', vendorName: 'VoltGrid Electrical & DG Engineers',
      nextDueDate: '2026-11-29', lastCompletedDate: '2026-08-29', status: 'In Progress', visitsLogged: 3,
      checklist: [
        { id: 'ck13', task: 'Change lube oil, oil filter, diesel filter, and air cleaner element', completed: true },
        { id: 'ck14', task: 'Test AMF auto-changeover panel transfer under simulated grid failure', completed: true },
        { id: 'ck15', task: 'Check battery specific gravity, terminal tightness, and coolant concentration', completed: false },
        { id: 'ck16', task: 'Verify exhaust acoustic enclosure and earthing pit resistance (< 2 Ohm)', completed: false },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-25T09:00:00Z',
    },
    {
      id: 'pm-ec-05', societyId: S1, scheduleCode: 'PM-2026-005',
      title: 'Quarterly Fire Safety Hydrant, Alarm & Extinguisher Inspection',
      assetCategory: 'Fire Safety', assetName: 'Fire Alarm Master, Jockey Pump & 40 Extinguishers', blockScope: 'Campus-wide',
      frequency: 'Quarterly', vendorId: 'vnd-ec-08', vendorName: 'RedAlert Fire & Life Safety Systems',
      nextDueDate: '2026-12-02', lastCompletedDate: '2026-09-02', status: 'Scheduled', visitsLogged: 3,
      checklist: [
        { id: 'ck17', task: 'Test hydrant line static pressure (maintain 7 kg/cm²) and jockey pump auto-cut', completed: false },
        { id: 'ck18', task: 'Verify pressure gauge green zone and safety pin seals on all ABC/CO2 cylinders', completed: false },
        { id: 'ck19', task: 'Trigger sample smoke detector and manual call point test per block', completed: false },
        { id: 'ck20', task: 'Inspect emergency exit signage, staircase pressurization & fire hose reels', completed: false },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-18T09:00:00Z',
    },
    {
      id: 'pm-ec-06', societyId: S1, scheduleCode: 'PM-2026-006',
      title: 'Monthly Water Pump & Hydro-Pneumatic Pressure Tank Maintenance',
      assetCategory: 'Water Pump', assetName: 'Grundfos Booster Sets A-B & C-E', blockScope: 'Pump Rooms 1 & 2',
      frequency: 'Monthly', vendorId: 'vnd-ec-07', vendorName: 'HydroFlow Plumbing & Pump Tech',
      nextDueDate: '2026-11-25', lastCompletedDate: '2026-10-25', status: 'Overdue', visitsLogged: 10,
      checklist: [
        { id: 'ck21', task: 'Check mechanical seals for gland leakage and motor bearing temperature', completed: false },
        { id: 'ck22', task: 'Verify VFD alternating duty cycle and pressure transducer calibration', completed: false },
        { id: 'ck23', task: 'Check diaphragm pre-charge air pressure in expansion vessel', completed: false },
        { id: 'ck24', task: 'Clean suction strainer basket and test dry-run protection relay', completed: false },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-25T09:00:00Z',
    },
    {
      id: 'pm-ec-07', societyId: S1, scheduleCode: 'PM-2026-007',
      title: 'Monthly STP Effluent Quality & Blower Belt Inspection',
      assetCategory: 'STP', assetName: 'MBBR Sewage Treatment Plant 120 KLD', blockScope: 'South Service Yard',
      frequency: 'Monthly', vendorId: 'vnd-ec-09', vendorName: 'Sahyadri Civil & STP Infra Services',
      nextDueDate: '2026-11-30', lastCompletedDate: '2026-10-30', status: 'Scheduled', visitsLogged: 10,
      checklist: [
        { id: 'ck25', task: 'Measure treated water pH (6.5–8.0), BOD, and residual chlorine for flushing reuse', completed: true },
        { id: 'ck26', task: 'Inspect twin air blower V-belts and grease bearings', completed: false },
        { id: 'ck27', task: 'Backwash multi-grade sand filter and activated carbon filter', completed: false },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-18T09:00:00Z',
    },
    {
      id: 'pm-ec-08', societyId: S1, scheduleCode: 'PM-2026-008',
      title: 'Weekly Swimming Pool Filtration & Chlorine Balancing',
      assetCategory: 'Water Treatment Plant', assetName: 'Clubhouse Pool Plant & Softener', blockScope: 'Clubhouse',
      frequency: 'Weekly', vendorId: 'vnd-ec-10', vendorName: 'GreenScape Horticulture & Pool Care',
      nextDueDate: '2026-11-26', lastCompletedDate: '2026-11-19', status: 'Completed', visitsLogged: 46,
      evidenceNote: 'pH 7.4, Free Chlorine 1.6 ppm verified. Sand filter backwashed at 06:30 AM.',
      checklist: [
        { id: 'ck28', task: 'Test pool pH and chlorine levels before morning opening', completed: true },
        { id: 'ck29', task: 'Vacuum pool floor and scrub waterline tiles', completed: true },
        { id: 'ck30', task: 'Clean skimmer baskets and backwash filtration vessel', completed: true },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-26T07:30:00Z',
    },
    {
      id: 'pm-ec-09', societyId: S1, scheduleCode: 'PM-2026-009',
      title: 'Quarterly LT Electrical Panel Thermography & Tightness Check',
      assetCategory: 'Electrical Panel', assetName: 'Main LT 800A & APFC Panels', blockScope: 'Main Substation',
      frequency: 'Quarterly', vendorId: 'vnd-ec-06', vendorName: 'VoltGrid Electrical & DG Engineers',
      nextDueDate: '2026-12-12', lastCompletedDate: '2026-09-12', status: 'Scheduled', visitsLogged: 3,
      checklist: [
        { id: 'ck31', task: 'Infrared thermal scan of busbars and incoming ACB terminals', completed: false },
        { id: 'ck32', task: 'Verify APFC power factor maintains ≥ 0.98 lagging', completed: false },
        { id: 'ck33', task: 'Clean panel dust filters and test earth leakage relays', completed: false },
      ],
      createdAt: '2026-01-01T09:00:00Z', updatedAt: '2026-11-10T09:00:00Z',
    },
    {
      id: 'pm-ec-10', societyId: S1, scheduleCode: 'PM-2026-010',
      title: 'Annual Overhead & Underground Water Tank Disinfection',
      assetCategory: 'Water Treatment Plant', assetName: '5 Block Overhead Tanks & 2 UGT Sumps', blockScope: 'Blocks A–E',
      frequency: 'Annual', vendorId: 'vnd-ec-07', vendorName: 'HydroFlow Plumbing & Pump Tech',
      nextDueDate: '2026-12-18', lastCompletedDate: '2025-12-18', status: 'Scheduled', visitsLogged: 2,
      checklist: [
        { id: 'ck34', task: 'Mechanized dewatering and high-pressure jet wall scrubbing', completed: false },
        { id: 'ck35', task: 'UV anti-bacterial treatment and food-grade disinfectant spray', completed: false },
        { id: 'ck36', task: 'Submit NABL potable water lab test certificate to Managing Committee', completed: false },
      ],
      createdAt: '2025-12-01T09:00:00Z', updatedAt: '2026-11-10T09:00:00Z',
    },
  ];

  // 4 Security Guards for Emerald Crest
  const guards: SecurityGuard[] = [
    {
      id: 'grd-ec-01', societyId: S1, employeeCode: 'SS-401', name: 'Ramesh Shinde',
      agencyName: 'Sentinel Shield Security Force', phone: '+91 98221 55101',
      shift: 'Morning (06:00–14:00)', assignedPost: 'Main Entrance Gate 1',
      attendanceStatus: 'On Duty', checkedInAt: '05:55 AM', supervisorName: 'Subhash Pawar',
      createdAt: '2024-01-10T09:00:00Z', updatedAt: '2026-11-26T06:00:00Z',
    },
    {
      id: 'grd-ec-02', societyId: S1, employeeCode: 'SS-402', name: 'Ganesh Kamble',
      agencyName: 'Sentinel Shield Security Force', phone: '+91 98221 55102',
      shift: 'Morning (06:00–14:00)', assignedPost: 'Rear Delivery Gate 2',
      attendanceStatus: 'On Duty', checkedInAt: '06:02 AM', supervisorName: 'Subhash Pawar',
      createdAt: '2024-02-15T09:00:00Z', updatedAt: '2026-11-26T06:05:00Z',
    },
    {
      id: 'grd-ec-03', societyId: S1, employeeCode: 'SS-403', name: 'Dilip Gaikwad',
      agencyName: 'Sentinel Shield Security Force', phone: '+91 98221 55103',
      shift: 'Evening (14:00–22:00)', assignedPost: 'Main Entrance & Patrol',
      attendanceStatus: 'Off Duty', supervisorName: 'Subhash Pawar',
      createdAt: '2024-05-01T09:00:00Z', updatedAt: '2026-11-25T22:05:00Z',
    },
    {
      id: 'grd-ec-04', societyId: S1, employeeCode: 'SS-404', name: 'Santosh Yadav',
      agencyName: 'Sentinel Shield Security Force', phone: '+91 98221 55104',
      shift: 'Night (22:00–06:00)', assignedPost: 'CCTV Control & Perimeter',
      attendanceStatus: 'Off Duty', supervisorName: 'Subhash Pawar',
      createdAt: '2024-08-20T09:00:00Z', updatedAt: '2026-11-26T06:00:00Z',
    },
    {
      id: 'grd-ve-01', societyId: S2, employeeCode: 'KV-101', name: 'Manjunath Hegde',
      agencyName: 'Kaveri Integrated Security', phone: '+91 99004 12101',
      shift: 'Morning (06:00–14:00)', assignedPost: 'Main Gate',
      attendanceStatus: 'On Duty', checkedInAt: '05:58 AM', supervisorName: 'Srinivas Shetty',
      createdAt: '2024-03-01T09:00:00Z', updatedAt: '2026-11-26T06:00:00Z',
    },
  ];

  const incidents: SecurityIncident[] = [
    {
      id: 'inc-ec-01', societyId: S1, incidentCode: 'INC-2026-019', reportedAt: '2026-11-26 08:35',
      location: 'Basement Parking Zone E', severity: 'Low',
      summary: 'Unregistered visitor sedan parked in reserved EV slot PE-04 without dashboard pass.',
      reportedBy: 'Ramesh Shinde', actionTaken: 'Contacted Flat E-202; vehicle moved to designated Visitor Bay.',
      status: 'Resolved', createdAt: '2026-11-26T08:35:00Z', updatedAt: '2026-11-26T10:15:00Z',
    },
    {
      id: 'inc-ec-02', societyId: S1, incidentCode: 'INC-2026-018', reportedAt: '2026-11-25 23:10',
      location: 'Rear Service Gate 2', severity: 'Medium',
      summary: 'Late-night furniture tempo attempted entry past 10:00 PM society quiet hours.',
      reportedBy: 'Santosh Yadav', actionTaken: 'Entry politely declined per bylaws; scheduled for 09:00 AM morning slot.',
      status: 'Resolved', createdAt: '2026-11-25T23:10:00Z', updatedAt: '2026-11-25T23:25:00Z',
    },
    {
      id: 'inc-ec-03', societyId: S1, incidentCode: 'INC-2026-017', reportedAt: '2026-11-24 19:45',
      location: 'Clubhouse Perimeter North', severity: 'High',
      summary: 'Perimeter PTZ Camera #07 lost signal in Control Room monitor.',
      reportedBy: 'Dilip Gaikwad', actionTaken: 'Manual hourly guard patrol added to north deck; complaint CMP-2026-104 raised.',
      status: 'Investigating', createdAt: '2026-11-24T19:45:00Z', updatedAt: '2026-11-25T09:00:00Z',
    },
  ];

  const handovers: ShiftHandover[] = [
    {
      id: 'ho-ec-01', societyId: S1, date: '2026-11-26',
      fromShift: 'Night (22:00–06:00)', toShift: 'Morning (06:00–14:00)',
      handedOverBy: 'Santosh Yadav', receivedBy: 'Ramesh Shinde',
      keysVerified: true, walkieTalkiesCount: 4,
      notes: 'All 5 block terrace doors locked. Lift B-2 remains isolated for Apex Lift technician visit at 10 AM.',
      createdAt: '2026-11-26T06:00:00Z', updatedAt: '2026-11-26T06:00:00Z',
    },
    {
      id: 'ho-ec-02', societyId: S1, date: '2026-11-25',
      fromShift: 'Evening (14:00–22:00)', toShift: 'Night (22:00–06:00)',
      handedOverBy: 'Dilip Gaikwad', receivedBy: 'Santosh Yadav',
      keysVerified: true, walkieTalkiesCount: 4,
      notes: 'Pool closed at 9 PM. Extra patrol round required near Clubhouse North while Camera #07 is under maintenance.',
      createdAt: '2026-11-25T22:00:00Z', updatedAt: '2026-11-25T22:00:00Z',
    },
  ];

  const patrolCheckpoints: PatrolCheckpoint[] = [
    { id: 'pt-01', societyId: S1, checkpointName: 'Main Gate Boom Barrier & ANPR', zone: 'Entry Zone', scheduledTime: '08:00 AM', checked: true, checkedBy: 'Ramesh Shinde', checkedAt: '08:04 AM', createdAt: '2026-11-26T06:00:00Z', updatedAt: '2026-11-26T08:04:00Z' },
    { id: 'pt-02', societyId: S1, checkpointName: 'Basement Level 1 & 2 Ramps', zone: 'Parking', scheduledTime: '09:00 AM', checked: true, checkedBy: 'Ganesh Kamble', checkedAt: '09:08 AM', createdAt: '2026-11-26T06:00:00Z', updatedAt: '2026-11-26T09:08:00Z' },
    { id: 'pt-03', societyId: S1, checkpointName: 'Clubhouse North Pool Perimeter', zone: 'Amenity Zone', scheduledTime: '10:00 AM', checked: true, checkedBy: 'Ramesh Shinde', checkedAt: '10:05 AM', createdAt: '2026-11-26T06:00:00Z', updatedAt: '2026-11-26T10:05:00Z' },
    { id: 'pt-04', societyId: S1, checkpointName: 'DG Yard & Electrical Substation', zone: 'Utility Zone', scheduledTime: '11:00 AM', checked: false, createdAt: '2026-11-26T06:00:00Z', updatedAt: '2026-11-26T06:00:00Z' },
    { id: 'pt-05', societyId: S1, checkpointName: 'STP & South Jogging Perimeter Wall', zone: 'South Boundary', scheduledTime: '12:00 PM', checked: false, createdAt: '2026-11-26T06:00:00Z', updatedAt: '2026-11-26T06:00:00Z' },
    { id: 'pt-06', societyId: S1, checkpointName: 'Blocks A–E Terrace Access Doors', zone: 'Rooftops', scheduledTime: '01:00 PM', checked: false, createdAt: '2026-11-26T06:00:00Z', updatedAt: '2026-11-26T06:00:00Z' },
  ];

  // 10+ Visitor Records
  const visitors: VisitorRecord[] = [
    {
      id: 'vis-ec-01', societyId: S1, passCode: 'GP-482190', visitorName: 'Sandeep Kulkarni',
      phone: '+91 98201 77210', visitingFlat: 'A-101', category: 'Guest', vehicleNumber: 'MH14 DX 4412',
      entryTime: '2026-11-26 09:40', residentApproval: 'Pre-Approved', guardName: 'Ramesh Shinde',
      gateName: 'Main Gate 1', purpose: 'Family brunch visit', status: 'Inside',
      createdAt: '2026-11-26T08:00:00Z', updatedAt: '2026-11-26T09:40:00Z',
    },
    {
      id: 'vis-ec-02', societyId: S1, passCode: 'GP-482191', visitorName: 'Akash Jadhav (Amazon)',
      phone: '+91 90112 34098', visitingFlat: 'B-203', category: 'Delivery', vehicleNumber: 'MH12 PQ 8810',
      entryTime: '2026-11-26 10:12', exitTime: '2026-11-26 10:21', residentApproval: 'Approved', guardName: 'Ganesh Kamble',
      gateName: 'Delivery Gate 2', purpose: 'Parcel delivery', status: 'Exited',
      createdAt: '2026-11-26T10:12:00Z', updatedAt: '2026-11-26T10:21:00Z',
    },
    {
      id: 'vis-ec-03', societyId: S1, passCode: 'GP-482192', visitorName: 'Prashant Deshpande (Apex Lift)',
      phone: '+91 98230 10111', visitingFlat: 'Common — Block B', category: 'Contractor', vehicleNumber: 'MH12 TR 1190',
      entryTime: '2026-11-26 10:05', residentApproval: 'Approved', guardName: 'Ramesh Shinde',
      gateName: 'Main Gate 1', purpose: 'Lift B-2 guide shoe repair (WO-2026-041)', status: 'Inside',
      createdAt: '2026-11-26T10:05:00Z', updatedAt: '2026-11-26T10:05:00Z',
    },
    {
      id: 'vis-ec-04', societyId: S1, passCode: 'GP-482193', visitorName: 'Suresh Pawar (Uber)',
      phone: '+91 97641 22901', visitingFlat: 'C-402', category: 'Cab', vehicleNumber: 'MH12 TY 7734',
      entryTime: '2026-11-26 08:15', exitTime: '2026-11-26 08:23', residentApproval: 'Approved', guardName: 'Ramesh Shinde',
      gateName: 'Main Gate 1', purpose: 'Airport drop pickup', status: 'Exited',
      createdAt: '2026-11-26T08:15:00Z', updatedAt: '2026-11-26T08:23:00Z',
    },
    {
      id: 'vis-ec-05', societyId: S1, passCode: 'GP-482194', visitorName: 'Meena Salunkhe',
      phone: '+91 98501 66120', visitingFlat: 'D-301', category: 'Service Provider',
      entryTime: '2026-11-26 07:30', residentApproval: 'Pre-Approved', guardName: 'Ganesh Kamble',
      gateName: 'Main Gate 1', purpose: 'Daily domestic help', status: 'Inside',
      createdAt: '2026-11-26T07:30:00Z', updatedAt: '2026-11-26T07:30:00Z',
    },
    {
      id: 'vis-ec-06', societyId: S1, passCode: 'GP-482195', visitorName: 'Dr. Kavita Gokhale',
      phone: '+91 98220 44109', visitingFlat: 'E-104', category: 'Guest', vehicleNumber: 'MH12 AB 9011',
      residentApproval: 'Pre-Approved', guardName: 'Ramesh Shinde',
      gateName: 'Main Gate 1', purpose: 'Afternoon social visit (Expected 04:00 PM)', status: 'Expected',
      createdAt: '2026-11-26T09:00:00Z', updatedAt: '2026-11-26T09:00:00Z',
    },
    {
      id: 'vis-ec-07', societyId: S1, passCode: 'GP-482196', visitorName: 'Raju Yadav (Urban Co. AC)',
      phone: '+91 91580 88212', visitingFlat: 'A-302', category: 'Service Provider', vehicleNumber: 'MH12 KL 3022',
      entryTime: '2026-11-26 10:45', residentApproval: 'Approved', guardName: 'Ganesh Kamble',
      gateName: 'Delivery Gate 2', purpose: 'Split AC servicing', status: 'Inside',
      createdAt: '2026-11-26T10:45:00Z', updatedAt: '2026-11-26T10:45:00Z',
    },
    {
      id: 'vis-ec-08', societyId: S1, passCode: 'GP-482197', visitorName: 'Vikas Mane (Blinkit)',
      phone: '+91 90490 11892', visitingFlat: 'B-104', category: 'Delivery',
      entryTime: '2026-11-26 09:10', exitTime: '2026-11-26 09:17', residentApproval: 'Approved', guardName: 'Ganesh Kamble',
      gateName: 'Delivery Gate 2', purpose: 'Grocery delivery', status: 'Exited',
      createdAt: '2026-11-26T09:10:00Z', updatedAt: '2026-11-26T09:17:00Z',
    },
    {
      id: 'vis-ec-09', societyId: S1, passCode: 'GP-482198', visitorName: 'Nikhil Deshmukh (Interior)',
      phone: '+91 98812 50321', visitingFlat: 'C-504', category: 'Contractor', vehicleNumber: 'MH14 GH 6512',
      entryTime: '2026-11-26 10:30', residentApproval: 'Pending', guardName: 'Ramesh Shinde',
      gateName: 'Main Gate 1', purpose: 'Modular wardrobe measurement', status: 'Inside',
      createdAt: '2026-11-26T10:30:00Z', updatedAt: '2026-11-26T10:30:00Z',
    },
    {
      id: 'vis-ec-10', societyId: S1, passCode: 'GP-482199', visitorName: 'Rohan Phadke',
      phone: '+91 98233 77819', visitingFlat: 'A-101', category: 'Guest', vehicleNumber: 'MH12 ZZ 2401',
      residentApproval: 'Pre-Approved', guardName: 'Ramesh Shinde',
      gateName: 'Main Gate 1', purpose: 'Evening dinner guest (Expected 07:30 PM)', status: 'Expected',
      createdAt: '2026-11-26T10:15:00Z', updatedAt: '2026-11-26T10:15:00Z',
    },
    {
      id: 'vis-ve-01', societyId: S2, passCode: 'VG-10021', visitorName: 'Kiran Kumar (Swiggy)',
      phone: '+91 99002 11200', visitingFlat: 'T1-102', category: 'Delivery',
      entryTime: '2026-11-26 10:20', residentApproval: 'Approved', guardName: 'Manjunath Hegde',
      gateName: 'Main Gate', purpose: 'Food delivery', status: 'Inside',
      createdAt: '2026-11-26T10:20:00Z', updatedAt: '2026-11-26T10:20:00Z',
    },
  ];

  // Sample Maintenance Invoices (November 2026 + October Overdue)
  const invoiceTargets = emerald.flats.slice(0, 18);
  const invoicesEmerald: MaintenanceInvoice[] = invoiceTargets.map((flat, idx) => {
    const base = flat.configuration === '4 BHK' ? 6200 : flat.configuration === '3 BHK' ? 4950 : 3850;
    const sinking = 750;
    const water = 600;
    const parking = 400;
    const additional = idx === 3 ? 1500 : 0; // e.g., Community Hall booking or move-in fee
    const isPaid = idx < 11;
    const isOverdueInv = idx >= 11 && idx < 15;
    const isPartial = idx === 15;
    const lateFee = isOverdueInv ? 250 : 0;
    const total = base + sinking + water + parking + additional + lateFee;
    const paidAmt = isPaid ? total : isPartial ? Math.round(total * 0.5) : 0;

    return {
      id: `inv-ec-${String(idx + 1).padStart(3, '0')}`,
      societyId: S1,
      invoiceNumber: `INV-EC-2611-${String(idx + 101)}`,
      flatNumber: flat.flatNumber,
      residentName: flat.currentTenantName || flat.ownerName,
      billingMonth: isOverdueInv ? 'October 2026' : 'November 2026',
      chargeHeads: [
        { label: `Maintenance (${flat.areaSqFt} sq.ft)`, amount: base },
        { label: 'Sinking Fund Contribution', amount: sinking },
        { label: 'Water & STP Utility Share', amount: water },
        { label: 'Covered Parking Maintenance', amount: parking },
      ],
      additionalCharges: additional,
      lateFee,
      totalAmount: total,
      amountPaid: paidAmt,
      dueDate: isOverdueInv ? '2026-10-15' : '2026-11-30',
      paidDate: isPaid ? '2026-11-08' : isPartial ? '2026-11-14' : undefined,
      paymentMode: isPaid || isPartial ? (idx % 2 === 0 ? 'UPI (Demo)' : 'NEFT / IMPS (Demo)') : undefined,
      receiptNumber: isPaid ? `RCP-2611-${String(idx + 501)}` : undefined,
      status: isPaid ? 'Paid' : isOverdueInv ? 'Overdue' : isPartial ? 'Partial' : 'Pending',
      createdAt: '2026-11-01T06:00:00Z',
      updatedAt: '2026-11-20T10:00:00Z',
    };
  });

  // Add B-203 explicit invoice so Tenant role sees their bill too
  invoicesEmerald.push({
    id: 'inv-ec-b203',
    societyId: S1,
    invoiceNumber: 'INV-EC-2611-203',
    flatNumber: 'B-203',
    residentName: 'Ananya Iyer',
    billingMonth: 'November 2026',
    chargeHeads: [
      { label: 'Maintenance (1120 sq.ft)', amount: 3850 },
      { label: 'Sinking Fund Contribution', amount: 750 },
      { label: 'Water & STP Utility Share', amount: 600 },
      { label: 'Covered Parking Maintenance', amount: 400 },
    ],
    additionalCharges: 0,
    lateFee: 0,
    totalAmount: 5600,
    amountPaid: 0,
    dueDate: '2026-11-30',
    status: 'Pending',
    createdAt: '2026-11-01T06:00:00Z',
    updatedAt: '2026-11-01T06:00:00Z',
  });

  const invoicesVeridian: MaintenanceInvoice[] = [
    {
      id: 'inv-ve-01', societyId: S2, invoiceNumber: 'INV-VE-2611-001', flatNumber: 'T1-101',
      residentName: veridian.flats[0].ownerName, billingMonth: 'November 2026',
      chargeHeads: [{ label: 'Monthly Maintenance', amount: 5200 }, { label: 'Water Charges', amount: 650 }],
      additionalCharges: 0, lateFee: 0, totalAmount: 5850, amountPaid: 5850,
      dueDate: '2026-11-20', paidDate: '2026-11-10', paymentMode: 'UPI (Demo)', receiptNumber: 'RCP-VE-101',
      status: 'Paid', createdAt: '2026-11-01T06:00:00Z', updatedAt: '2026-11-10T09:00:00Z',
    },
  ];

  // Financial Transactions (Audit-ready Ledger)
  const transactions: FinancialTransaction[] = [
    {
      id: 'txn-ec-01', societyId: S1, voucherNumber: 'RV-2611-001', date: '2026-11-12', type: 'Income',
      category: 'Maintenance Collection', description: 'November 2026 Flat Maintenance Batch Receipt (Blocks A–E)',
      partyName: 'Society Residents (78 Flats)', accountName: 'HDFC Operating A/C', amount: 492500,
      financialYear: 'FY 2026-27', referenceNote: 'NEFT/UPI Consolidated Batch #11', approvedBy: 'Deepak Joshi (Accountant)',
      createdAt: '2026-11-12T16:00:00Z', updatedAt: '2026-11-12T16:00:00Z',
    },
    {
      id: 'txn-ec-02', societyId: S1, voucherNumber: 'RV-2611-002', date: '2026-11-15', type: 'Income',
      category: 'Facility Booking Fees', description: 'Community Hall & Terrace Lawn Bookings (Nov)',
      partyName: 'Resident Bookings', accountName: 'HDFC Operating A/C', amount: 24500,
      financialYear: 'FY 2026-27', referenceNote: 'Booking Receipts FB-201 to FB-206', approvedBy: 'Deepak Joshi (Accountant)',
      createdAt: '2026-11-15T14:00:00Z', updatedAt: '2026-11-15T14:00:00Z',
    },
    {
      id: 'txn-ec-03', societyId: S1, voucherNumber: 'RV-2611-003', date: '2026-11-18', type: 'Income',
      category: 'FD Interest & Sinking Fund', description: 'Quarterly Interest Credit on Society Sinking Fund FD',
      partyName: 'State Bank of India', accountName: 'SBI Sinking Fund FD', amount: 38200,
      financialYear: 'FY 2026-27', referenceNote: 'SBI Advice #88210', approvedBy: 'Deepak Joshi (Accountant)',
      createdAt: '2026-11-18T11:00:00Z', updatedAt: '2026-11-18T11:00:00Z',
    },
    {
      id: 'txn-ec-04', societyId: S1, voucherNumber: 'PV-2611-001', date: '2026-11-05', type: 'Expense',
      category: 'Security Agency', description: 'October 2026 Security Guarding Invoice (12 Personnel)',
      partyName: 'Sentinel Shield Security Force', accountName: 'HDFC Operating A/C', amount: 135000,
      financialYear: 'FY 2026-27', referenceNote: 'Vendor Bill SS/26-27/104 (TDS deducted)', approvedBy: 'Rajeshwari Kulkarni',
      createdAt: '2026-11-05T12:00:00Z', updatedAt: '2026-11-05T12:00:00Z',
    },
    {
      id: 'txn-ec-05', societyId: S1, voucherNumber: 'PV-2611-002', date: '2026-11-06', type: 'Expense',
      category: 'Housekeeping & Waste', description: 'October 2026 Housekeeping Staff & Consumables',
      partyName: 'SparkleCrew Integrated Housekeeping', accountName: 'HDFC Operating A/C', amount: 105000,
      financialYear: 'FY 2026-27', referenceNote: 'Vendor Bill SC/26-27/089', approvedBy: 'Rajeshwari Kulkarni',
      createdAt: '2026-11-06T12:00:00Z', updatedAt: '2026-11-06T12:00:00Z',
    },
    {
      id: 'txn-ec-06', societyId: S1, voucherNumber: 'PV-2611-003', date: '2026-11-10', type: 'Expense',
      category: 'Common Area Electricity', description: 'MSEDCL Common Meter & Lift/Pump Power Bill',
      partyName: 'MSEDCL Pune Urban', accountName: 'HDFC Operating A/C', amount: 88400,
      financialYear: 'FY 2026-27', referenceNote: 'Consumer #17002948102', approvedBy: 'Deepak Joshi (Accountant)',
      createdAt: '2026-11-10T15:00:00Z', updatedAt: '2026-11-10T15:00:00Z',
    },
    {
      id: 'txn-ec-07', societyId: S1, voucherNumber: 'PV-2611-004', date: '2026-11-14', type: 'Expense',
      category: 'Lift & Asset AMC', description: 'Q3 Lift AMC Installment (10 Elevators)',
      partyName: 'Apex Vertical Lift Services Pvt Ltd', accountName: 'HDFC Operating A/C', amount: 120000,
      financialYear: 'FY 2026-27', referenceNote: 'AMC-2026-LFT Q3 Bill', approvedBy: 'Suresh Menon (Treasurer)',
      createdAt: '2026-11-14T11:30:00Z', updatedAt: '2026-11-14T11:30:00Z',
    },
    {
      id: 'txn-ec-08', societyId: S1, voucherNumber: 'PV-2611-005', date: '2026-11-19', type: 'Expense',
      category: 'Water & Diesel', description: 'DG Set Diesel Refill (200L) & Water Tanker Backup',
      partyName: 'Baner Petro & Utility Supply', accountName: 'Society Petty Cash', amount: 21400,
      financialYear: 'FY 2026-27', referenceNote: 'Cash Voucher #PC-119', approvedBy: 'Vikramaditya Naik',
      createdAt: '2026-11-19T17:00:00Z', updatedAt: '2026-11-19T17:00:00Z',
    },
    {
      id: 'txn-ve-01', societyId: S2, voucherNumber: 'VE-RV-001', date: '2026-11-10', type: 'Income',
      category: 'Maintenance Collection', description: 'November Maintenance Receipts',
      partyName: 'Veridian Residents', accountName: 'HDFC Operating A/C', amount: 210000,
      financialYear: 'FY 2026-27', referenceNote: 'Batch Nov', approvedBy: 'Nikhil Rao',
      createdAt: '2026-11-10T10:00:00Z', updatedAt: '2026-11-10T10:00:00Z',
    },
  ];

  const budgets: BudgetLine[] = [
    { id: 'bdg-01', societyId: S1, financialYear: 'FY 2026-27', head: 'Security & Guarding Services', allocatedAnnual: 1680000, spentToDate: 1080000, createdAt: '2026-04-01T00:00:00Z', updatedAt: '2026-11-20T00:00:00Z' },
    { id: 'bdg-02', societyId: S1, financialYear: 'FY 2026-27', head: 'Housekeeping & Horticulture', allocatedAnnual: 1560000, spentToDate: 1015000, createdAt: '2026-04-01T00:00:00Z', updatedAt: '2026-11-20T00:00:00Z' },
    { id: 'bdg-03', societyId: S1, financialYear: 'FY 2026-27', head: 'Common Utilities (Electricity & Water)', allocatedAnnual: 1200000, spentToDate: 742000, createdAt: '2026-04-01T00:00:00Z', updatedAt: '2026-11-20T00:00:00Z' },
    { id: 'bdg-04', societyId: S1, financialYear: 'FY 2026-27', head: 'AMC Contracts (Lift, CCTV, Fire, DG, STP)', allocatedAnnual: 1750000, spentToDate: 1185000, createdAt: '2026-04-01T00:00:00Z', updatedAt: '2026-11-20T00:00:00Z' },
    { id: 'bdg-05', societyId: S1, financialYear: 'FY 2026-27', head: 'Civil Repairs & Preventive Maintenance', allocatedAnnual: 650000, spentToDate: 390000, createdAt: '2026-04-01T00:00:00Z', updatedAt: '2026-11-20T00:00:00Z' },
    { id: 'bdg-06', societyId: S1, financialYear: 'FY 2026-27', head: 'Community Events & Administration', allocatedAnnual: 320000, spentToDate: 198000, createdAt: '2026-04-01T00:00:00Z', updatedAt: '2026-11-20T00:00:00Z' },
  ];

  // Facility Bookings
  const bookings: FacilityBooking[] = [
    {
      id: 'bk-ec-01', societyId: S1, bookingCode: 'FB-2026-201', facility: 'Community Hall',
      flatNumber: 'A-101', residentName: 'Rohan Deshmukh', date: '2026-11-28',
      timeSlot: '05:00 PM – 10:00 PM', guestsCount: 65, purpose: 'Daughter 5th Birthday Celebration',
      charges: 5000, status: 'Approved', createdAt: '2026-11-18T10:00:00Z', updatedAt: '2026-11-19T09:00:00Z',
    },
    {
      id: 'bk-ec-02', societyId: S1, bookingCode: 'FB-2026-202', facility: 'Badminton & Tennis Court',
      flatNumber: 'B-203', residentName: 'Ananya Iyer', date: '2026-11-27',
      timeSlot: '06:00 PM – 08:00 PM', guestsCount: 4, purpose: 'Evening Badminton Doubles',
      charges: 300, status: 'Approved', createdAt: '2026-11-24T12:00:00Z', updatedAt: '2026-11-24T13:00:00Z',
    },
    {
      id: 'bk-ec-03', societyId: S1, bookingCode: 'FB-2026-203', facility: 'Clubhouse Lounge',
      flatNumber: 'C-402', residentName: 'Siddharth Joshi', date: '2026-11-29',
      timeSlot: '10:00 AM – 02:00 PM', guestsCount: 25, purpose: 'Family Get-Together Brunch',
      charges: 2500, status: 'Pending', createdAt: '2026-11-25T16:00:00Z', updatedAt: '2026-11-25T16:00:00Z',
    },
    {
      id: 'bk-ec-04', societyId: S1, bookingCode: 'FB-2026-204', facility: 'Terrace Garden Lawn',
      flatNumber: 'D-301', residentName: 'Meera Nair', date: '2026-12-05',
      timeSlot: '05:00 PM – 10:00 PM', guestsCount: 80, purpose: '25th Anniversary Dinner',
      charges: 6500, status: 'Pending', createdAt: '2026-11-26T08:00:00Z', updatedAt: '2026-11-26T08:00:00Z',
    },
    {
      id: 'bk-ec-05', societyId: S1, bookingCode: 'FB-2026-205', facility: 'Swimming Pool',
      flatNumber: 'E-104', residentName: 'Karan Malhotra', date: '2026-11-27',
      timeSlot: '07:00 AM – 09:00 AM', guestsCount: 3, purpose: 'Morning Lap Session (Guest Pass)',
      charges: 500, status: 'Approved', createdAt: '2026-11-25T11:00:00Z', updatedAt: '2026-11-25T12:00:00Z',
    },
  ];

  // Announcements
  const announcements: Announcement[] = [
    {
      id: 'ann-ec-01', societyId: S1, title: 'Scheduled DG Set B-Check & 20-Minute Power Changeover Test',
      category: 'Maintenance', priority: 'Urgent', audience: 'All Residents',
      content: 'VoltGrid Engineers will perform the quarterly B-Check and AMF load transfer test on Saturday, 28 Nov 2026 between 11:00 AM and 11:20 AM. Elevators will remain parked at ground floor during the 20-minute switchover window.',
      publishedBy: 'Vikramaditya Naik (Facility Manager)', publishedDate: '2026-11-25', pinned: true,
      createdAt: '2026-11-25T11:00:00Z', updatedAt: '2026-11-25T11:00:00Z',
    },
    {
      id: 'ann-ec-02', societyId: S1, title: 'November 2026 Maintenance Invoices Due by 30 November',
      category: 'Financial', priority: 'Important', audience: 'Owners Only',
      content: 'Kindly clear November maintenance dues on or before 30 Nov 2026 to avoid the standard 1.5% late fee applicable from 1 Dec. Receipts can be viewed immediately in the Maintenance Billing portal.',
      publishedBy: 'Suresh Menon (Treasurer)', publishedDate: '2026-11-20', pinned: true,
      createdAt: '2026-11-20T09:00:00Z', updatedAt: '2026-11-20T09:00:00Z',
    },
    {
      id: 'ann-ec-03', societyId: S1, title: 'Updated Visitor Vehicle Parking Protocol for Weekend Guests',
      category: 'Security', priority: 'Normal', audience: 'All Residents',
      content: 'All guest four-wheelers must display the gate-issued visitor bay tag and park strictly in Visitor Bays V1–V18. Pre-approving guests in HousingPilot speeds up Main Gate entry.',
      publishedBy: 'Rajeshwari Kulkarni (Society Admin)', publishedDate: '2026-11-16', pinned: false,
      createdAt: '2026-11-16T15:00:00Z', updatedAt: '2026-11-16T15:00:00Z',
    },
    {
      id: 'ann-ec-04', societyId: S1, title: 'Annual Winter Community Cultural Evening — 12 December',
      category: 'Event', priority: 'Normal', audience: 'All Residents',
      content: 'Join neighbors at the Central Courtyard Lawn on Saturday, 12 Dec from 6:30 PM onwards for live acoustic music, kids showcase, and community dinner. Cultural committee registrations open until 5 Dec.',
      publishedBy: 'Meenakshi Deshpande (Committee Secretary)', publishedDate: '2026-11-22', pinned: false,
      createdAt: '2026-11-22T18:00:00Z', updatedAt: '2026-11-22T18:00:00Z',
    },
    {
      id: 'ann-ve-01', societyId: S2, title: 'Tower 1 & 2 Overhead Tank Cleaning Schedule',
      category: 'Maintenance', priority: 'Important', audience: 'All Residents',
      content: 'Scheduled tank disinfection on Sunday 29 Nov from 10:00 AM to 2:00 PM.',
      publishedBy: 'Nikhil Rao', publishedDate: '2026-11-24', pinned: true,
      createdAt: '2026-11-24T10:00:00Z', updatedAt: '2026-11-24T10:00:00Z',
    },
  ];

  // Meetings & Minutes
  const meetings: SocietyMeeting[] = [
    {
      id: 'mtg-ec-01', societyId: S1, meetingCode: 'MCM-2026-11',
      title: 'Monthly Managing Committee Review — November 2026',
      meetingType: 'Managing Committee', date: '2026-11-15', time: '10:30 AM',
      venue: 'Clubhouse Conference Room', chairperson: 'Rajeshwari Kulkarni',
      attendees: ['Rajeshwari Kulkarni', 'Meenakshi Deshpande', 'Suresh Menon', 'Vikramaditya Naik', 'Deepak Joshi'],
      agenda: [
        'Review Q3 Maintenance Collection & Overdue Aging',
        'STP AMC Renewal & Vendor RFP Comparison (Sahyadri Civil expiry)',
        'Fire Safety Form-B Compliance Audit & CCTV AMC Renewal',
        'Approval of EV Charging Bay Load Extension in Block D',
      ],
      minutesSummary: 'Committee reviewed 91% collection rate for Q3. Approved issuing fresh 3-vendor RFP for STP maintenance following expiry of Sahyadri Civil contract on 15 Nov. Authorized RedAlert Fire Safety renewal quote subject to 5% negotiation.',
      resolutions: [
        'RES-11-01: Issue open RFP for 120 KLD STP annual operations & maintenance by 25 Nov.',
        'RES-11-02: Approve renewal of RedAlert Fire Safety AMC for FY 2026-27 up to ₹1,85,000.',
        'RES-11-03: Enforce pre-approval visitor pass policy at Main Gate effective 1 Dec.',
      ],
      actionItems: [
        { id: 'ai-1', task: 'Float STP AMC RFP to 3 shortlisted environmental agencies', owner: 'Vikramaditya Naik', dueDate: '2026-11-28', completed: true },
        { id: 'ai-2', task: 'Issue overdue maintenance reminder notices to 4 aging flats', owner: 'Deepak Joshi', dueDate: '2026-11-27', completed: false },
        { id: 'ai-3', task: 'Finalize CCTV & Security Agency renewal proposals', owner: 'Suresh Menon', dueDate: '2026-12-05', completed: false },
      ],
      status: 'Completed', createdAt: '2026-11-10T09:00:00Z', updatedAt: '2026-11-16T11:00:00Z',
    },
    {
      id: 'mtg-ec-02', societyId: S1, meetingCode: 'SGB-2026-12',
      title: 'Special General Body Meeting — Annual Budget & Solar Rooftop Proposal',
      meetingType: 'Special General Body', date: '2026-12-06', time: '11:00 AM',
      venue: 'Community Hall', chairperson: 'Rajeshwari Kulkarni',
      attendees: ['All Managing Committee Members', 'Flat Owners (Quorum 34+ flats)'],
      agenda: [
        'Presentation of 40 kWp Rooftop Solar Captive Plant ROI Proposal',
        'Review of FY 2026-27 Sinking Fund Utilization',
        'Security Agency Contract Renewal Approval',
      ],
      minutesSummary: 'Scheduled session. Agenda packet circulated to all flat owners 14 days in advance per Maharashtra Cooperative Societies Bylaws.',
      resolutions: [],
      actionItems: [
        { id: 'ai-4', task: 'Circulate 3 solar EPC vendor quotations in notice board', owner: 'Meenakshi Deshpande', dueDate: '2026-11-30', completed: false },
      ],
      status: 'Scheduled', createdAt: '2026-11-20T09:00:00Z', updatedAt: '2026-11-20T09:00:00Z',
    },
  ];

  // Demo Users representing ALL 10 roles (including 1 Society Admin, 2 Committee Members, 1 Facility Manager, 4 Security Guards)
  const users: DemoUser[] = [
    {
      id: 'usr-super-admin', societyId: 'ALL', name: 'Arvind Subramanian',
      email: 'arvind.ops@housingpilot-demo.in', phone: '+91 98200 10001',
      role: 'Platform Super Admin', membershipStatus: 'Active',
      designation: 'SaaS Platform Director (Multi-Tenant)', lastActive: 'Just now',
      createdAt: '2022-01-01T00:00:00Z', updatedAt: '2026-11-26T09:00:00Z',
    },
    {
      id: 'usr-soc-admin', societyId: S1, name: 'Rajeshwari Kulkarni',
      email: 'admin@emeraldcrest-demo.in', phone: '+91 98201 20002',
      role: 'Society Admin', membershipStatus: 'Active', flatNumber: 'A-301',
      designation: 'Chairperson & Society Administrator', lastActive: '5 mins ago',
      createdAt: '2022-04-01T00:00:00Z', updatedAt: '2026-11-26T09:00:00Z',
    },
    {
      id: 'usr-comm-1', societyId: S1, name: 'Meenakshi Deshpande',
      email: 'secretary@emeraldcrest-demo.in', phone: '+91 98201 20003',
      role: 'Committee Member', membershipStatus: 'Active', flatNumber: 'B-404',
      designation: 'Hon. Secretary (Managing Committee)', lastActive: '1 hour ago',
      createdAt: '2023-04-01T00:00:00Z', updatedAt: '2026-11-25T18:00:00Z',
    },
    {
      id: 'usr-comm-2', societyId: S1, name: 'Suresh Menon',
      email: 'treasurer@emeraldcrest-demo.in', phone: '+91 98201 20004',
      role: 'Committee Member', membershipStatus: 'Active', flatNumber: 'C-202',
      designation: 'Hon. Treasurer (Managing Committee)', lastActive: '2 hours ago',
      createdAt: '2023-04-01T00:00:00Z', updatedAt: '2026-11-25T17:00:00Z',
    },
    {
      id: 'usr-fac-mgr', societyId: S1, name: 'Vikramaditya Naik',
      email: 'facility@emeraldcrest-demo.in', phone: '+91 98201 20005',
      role: 'Facility Manager', membershipStatus: 'Active',
      designation: 'Estate & Facility Operations Manager', lastActive: '12 mins ago',
      createdAt: '2023-06-15T00:00:00Z', updatedAt: '2026-11-26T09:15:00Z',
    },
    {
      id: 'usr-sec-sup', societyId: S1, name: 'Subhash Pawar',
      email: 'security.sup@emeraldcrest-demo.in', phone: '+91 98201 20006',
      role: 'Security Supervisor', membershipStatus: 'Active',
      designation: 'Chief Security Supervisor', lastActive: '18 mins ago',
      createdAt: '2024-01-01T00:00:00Z', updatedAt: '2026-11-26T08:45:00Z',
    },
    {
      id: 'usr-guard-1', societyId: S1, name: 'Ramesh Shinde',
      email: 'gate1@emeraldcrest-demo.in', phone: '+91 98221 55101',
      role: 'Security Guard', membershipStatus: 'Active',
      designation: 'Main Gate Security Guard (Morning Shift)', lastActive: 'Active at Gate 1',
      createdAt: '2024-01-10T00:00:00Z', updatedAt: '2026-11-26T06:00:00Z',
    },
    {
      id: 'usr-guard-2', societyId: S1, name: 'Ganesh Kamble',
      email: 'gate2@emeraldcrest-demo.in', phone: '+91 98221 55102',
      role: 'Security Guard', membershipStatus: 'Active',
      designation: 'Delivery Gate Guard (Morning Shift)', lastActive: 'Active at Gate 2',
      createdAt: '2024-02-15T00:00:00Z', updatedAt: '2026-11-26T06:02:00Z',
    },
    {
      id: 'usr-guard-3', societyId: S1, name: 'Dilip Gaikwad',
      email: 'guard.evening@emeraldcrest-demo.in', phone: '+91 98221 55103',
      role: 'Security Guard', membershipStatus: 'Active',
      designation: 'Security Guard (Evening Shift)', lastActive: 'Yesterday 22:05',
      createdAt: '2024-05-01T00:00:00Z', updatedAt: '2026-11-25T22:05:00Z',
    },
    {
      id: 'usr-guard-4', societyId: S1, name: 'Santosh Yadav',
      email: 'guard.night@emeraldcrest-demo.in', phone: '+91 98221 55104',
      role: 'Security Guard', membershipStatus: 'Active',
      designation: 'Security Guard (Night Shift)', lastActive: 'Today 06:00',
      createdAt: '2024-08-20T00:00:00Z', updatedAt: '2026-11-26T06:00:00Z',
    },
    {
      id: 'usr-accountant', societyId: S1, name: 'Deepak Joshi',
      email: 'accounts@emeraldcrest-demo.in', phone: '+91 98201 20007',
      role: 'Accountant', membershipStatus: 'Active',
      designation: 'Society Chartered Billing Accountant', lastActive: '35 mins ago',
      createdAt: '2023-04-01T00:00:00Z', updatedAt: '2026-11-26T09:00:00Z',
    },
    {
      id: 'usr-resident-owner', societyId: S1, name: 'Rohan Deshmukh',
      email: 'rohan.deshmukh@example.in', phone: '+91 98204 11201',
      role: 'Resident / Flat Owner', membershipStatus: 'Active', flatNumber: 'A-101',
      designation: 'Flat Owner — A-101', lastActive: '42 mins ago',
      createdAt: '2022-06-15T00:00:00Z', updatedAt: '2026-11-26T08:30:00Z',
    },
    {
      id: 'usr-tenant', societyId: S1, name: 'Ananya Iyer',
      email: 'ananya.iyer@example.in', phone: '+91 97652 88203',
      role: 'Tenant', membershipStatus: 'Active', flatNumber: 'B-203',
      designation: 'Registered Tenant — B-203', lastActive: '1 hour ago',
      createdAt: '2024-09-10T00:00:00Z', updatedAt: '2026-11-25T19:00:00Z',
    },
    {
      id: 'usr-vendor', societyId: S1, name: 'Prashant Deshpande',
      email: 'support@apexlifts-demo.in', phone: '+91 98230 10111',
      role: 'Vendor', membershipStatus: 'Active', vendorId: 'vnd-ec-01',
      designation: 'Apex Vertical Lift Services Pvt Ltd', lastActive: '25 mins ago',
      createdAt: '2024-04-01T00:00:00Z', updatedAt: '2026-11-26T10:05:00Z',
    },
  ];

  const activities: ActivityLogEntry[] = [
    { id: 'act-1', societyId: S1, module: 'Visitors', summary: 'Checked in contractor Prashant Deshpande (Apex Lift) at Main Gate 1', actor: 'Ramesh Shinde', timestamp: 'Today, 10:05 AM', createdAt: '2026-11-26T10:05:00Z', updatedAt: '2026-11-26T10:05:00Z' },
    { id: 'act-2', societyId: S1, module: 'Complaints', summary: 'Resolved CMP-2026-105 (Parking violation in PE-04)', actor: 'Subhash Pawar', timestamp: 'Today, 10:15 AM', createdAt: '2026-11-26T10:15:00Z', updatedAt: '2026-11-26T10:15:00Z' },
    { id: 'act-3', societyId: S1, module: 'Preventive Maintenance', summary: 'Completed Weekly Swimming Pool Filtration & Chlorine Balancing', actor: 'GreenScape Care', timestamp: 'Today, 07:30 AM', createdAt: '2026-11-26T07:30:00Z', updatedAt: '2026-11-26T07:30:00Z' },
    { id: 'act-4', societyId: S1, module: 'Complaints', summary: 'New complaint CMP-2026-111 logged for EV bay breaker tripping (A-204)', actor: 'Nikhil Bhatia', timestamp: 'Today, 07:50 AM', createdAt: '2026-11-26T07:50:00Z', updatedAt: '2026-11-26T07:50:00Z' },
    { id: 'act-5', societyId: S1, module: 'Facility Booking', summary: 'New booking request FB-2026-204 for Terrace Garden Lawn (D-301)', actor: 'Meera Nair', timestamp: 'Today, 08:00 AM', createdAt: '2026-11-26T08:00:00Z', updatedAt: '2026-11-26T08:00:00Z' },
    { id: 'act-6', societyId: S1, module: 'Announcements', summary: 'Published Urgent Notice: Scheduled DG Set B-Check on 28 Nov', actor: 'Vikramaditya Naik', timestamp: 'Yesterday, 11:00 AM', createdAt: '2026-11-25T11:00:00Z', updatedAt: '2026-11-25T11:00:00Z' },
    { id: 'act-7', societyId: S2, module: 'Announcements', summary: 'Published Tank Cleaning Schedule for Tower 1 & 2', actor: 'Nikhil Rao', timestamp: '24 Nov, 10:00 AM', createdAt: '2026-11-24T10:00:00Z', updatedAt: '2026-11-24T10:00:00Z' },
  ];

  return {
    societies,
    activeSocietyId: S1,
    activeUserId: 'usr-soc-admin',
    users,
    blocks: [...emerald.blocks, ...veridian.blocks],
    flats: [...emerald.flats, ...veridian.flats],
    residents: [...emerald.residents, ...veridian.residents],
    complaints: [...complaintsEmerald, ...complaintsVeridian],
    vendors,
    workOrders,
    assets: [...assetsEmerald, ...assetsVeridian],
    amcs,
    preventiveMaintenances,
    guards,
    incidents,
    handovers,
    patrolCheckpoints,
    visitors,
    invoices: [...invoicesEmerald, ...invoicesVeridian],
    transactions,
    budgets,
    bookings,
    announcements,
    meetings,
    activities,
  };
}
