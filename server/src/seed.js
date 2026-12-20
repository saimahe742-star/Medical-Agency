import 'dotenv/config';
import User from './models/User.js';
import Medicine from './models/Medicine.js';
import ServiceArea from './models/ServiceArea.js';
import Order from './models/Order.js';
import { GST_RATE, isValidEmail, round2 } from './utils.js';

/* ------------------------------------------------------------------ */
/* Seed data                                                           */
/* ------------------------------------------------------------------ */

export const AREAS = [
  {
    name: 'Erode',
    code: 'ERO',
    note: 'Same-day dispatch before 2:00 PM',
    sortOrder: 1,
    pincodes: ['638001', '638002', '638003', '638004', '638009', '638011'],
  },
  {
    name: 'Karur',
    code: 'KRR',
    note: 'Next-morning route',
    sortOrder: 2,
    pincodes: ['639001', '639002', '639003', '639004', '639006'],
  },
  {
    name: 'Namakkal',
    code: 'NMK',
    note: 'Daily medical transit',
    sortOrder: 3,
    pincodes: ['637001', '637002', '637003', '637004', '637211'],
  },
  {
    name: 'Salem',
    code: 'SLM',
    note: 'Hospital supply lines',
    sortOrder: 4,
    pincodes: ['636001', '636002', '636003', '636004', '636005', '636016'],
  },
];

// [brandName, salt, manufacturer, category, dosageForm, packSize, wholesaleRate, mrp, stock, batchNumber, description]
export const MEDICINES = [
  ['Dolo 650 Tablet', 'Paracetamol (650mg)', 'Micro Labs Ltd', 'Analgesics, NSAIDs & Pain Relief', 'Tablet', '15 Tablets Strip', 28.5, 31, 1200, 'DLO-2651', 'Used for fever and mild to moderate pain.'],
  ['Montair-LC Tablet', 'Montelukast (10mg) + Levocetirizine (5mg)', 'Cipla Ltd', 'Respiratory & Anti-Allergics', 'Tablet', '10x10 Tablets Strip Box', 148, 188, 370, 'MNT-4410', 'Used in allergic rhinitis and allergy-linked respiratory symptoms.'],
  ['Zerodol-SP Tablet', 'Aceclofenac (100mg) + Paracetamol (325mg) + Serratiopeptidase (15mg)', 'Ipca Laboratories', 'Analgesics, NSAIDs & Pain Relief', 'Tablet', '10x10 Tablets Strip Box', 86.4, 110, 540, 'ZRD-3302', 'Used for pain, inflammation and swelling.'],
  ['Pan-D Capsule', 'Pantoprazole (40mg) + Domperidone (30mg)', 'Alkem Laboratories', 'Gastrointestinal & Antacids', 'Capsule', '10x15 Capsules Box', 158, 204, 460, 'PND-1198', 'Used for acidity, reflux and associated nausea.'],
  ['Becadexamin Softgel Capsule', 'Multivitamins + Multiminerals + Trace Elements', 'GlaxoSmithKline', 'Vitamins, Minerals & Supplements', 'Capsule', '1x30 Softgels Bottle', 46.5, 60, 620, 'BCD-7781', 'Daily multivitamin and mineral support.'],
  ['Shelcal 500 Tablet', 'Calcium Carbonate (1250mg) eq. to Elemental Calcium (500mg) + Vitamin D3 (250 IU)', 'Torrent Pharmaceuticals', 'Vitamins, Minerals & Supplements', 'Tablet', '15 Tablets Strip', 88, 118, 680, 'SHL-2240', 'Calcium and vitamin D3 supplementation.'],
  ['Telma-H 40/12.5 Tablet', 'Telmisartan (40mg) + Hydrochlorothiazide (12.5mg)', 'Glenmark Pharmaceuticals', 'Cardiovascular & Anti-Hypertensives', 'Tablet', '10x15 Tablets Box', 174, 224, 410, 'TLM-5612', 'Used for hypertension management as prescribed.'],
  ['Azithral 500 Tablet', 'Azithromycin (500mg)', 'Alembic Pharmaceuticals', 'Antibiotics & Anti-Infectives', 'Tablet', '5 Tablets Strip', 92, 121, 260, 'AZT-9034', 'Macrolide antibiotic for susceptible bacterial infections.'],
  ['Augmentin 625 Duo Tablet', 'Amoxicillin (500mg) + Clavulanic Acid (125mg)', 'GlaxoSmithKline', 'Antibiotics & Anti-Infectives', 'Tablet', '10x10 Tablets Strip Box', 182.4, 228, 190, 'AGM-6150', 'Penicillin antibiotic with clavulanate for susceptible infections.'],
  ['Glycomet GP2 Tablet', 'Metformin (500mg) + Glibenclamide (2mg)', 'USV Pvt Ltd', 'Antidiabetics', 'Tablet', '10x15 Tablets Box', 96.5, 124, 310, 'GLC-4428', 'Used for type 2 diabetes as prescribed.'],
  ['Ascoril LS Syrup', 'Ambroxol + Levosalbutamol + Guaifenesin', 'Glenmark Pharmaceuticals', 'Respiratory & Anti-Allergics', 'Syrup', '100ml Bottle', 104, 132, 145, 'ASC-3350', 'Cough syrup for productive cough associated with bronchospasm.'],
  ['Pantocid 40 Tablet', 'Pantoprazole (40mg)', 'Sun Pharmaceutical', 'Gastrointestinal & Antacids', 'Tablet', '15 Tablets Strip', 98, 138, 0, 'PNT-7120', 'Used for acid reflux and peptic ulcer management.'],
  ['Zedex Syrup', 'Chlorpheniramine Maleate + Dextromethorphan HBr', 'Wockhardt Ltd', 'Respiratory & Anti-Allergics', 'Syrup', '100ml Bottle', 112, 142, 22, 'ZDX-6674', 'Cough syrup for dry, irritating cough.'],
  ['Neurobion Forte Tablet', 'Vitamin B1, B2, B3, B5, B6, B12', 'Merck Ltd', 'Vitamins, Minerals & Supplements', 'Tablet', '30 Tablets Strip', 34, 43, 540, 'NRB-8820', 'B-complex vitamin support for nerve health.'],
  ['Sumo Tablet', 'Nimesulide (100mg) + Paracetamol (325mg)', 'Alkem Laboratories', 'Analgesics, NSAIDs & Pain Relief', 'Tablet', '10x10 Tablets Strip Box', 62, 85, 84, 'SMO-1523', 'Used for fever and acute pain.'],
  ['Cetzine Tablet', 'Cetirizine Hydrochloride (10mg)', 'GlaxoSmithKline', 'Respiratory & Anti-Allergics', 'Tablet', '10 Tablets Strip', 12.5, 18, 900, 'CTZ-9910', 'Antihistamine used for allergy symptoms.'],
  ['Betadine Ointment', 'Povidone Iodine 5% w/w', 'Win-Medicare', 'Topical & Antiseptics', 'Ointment', '20g Tube', 68, 92, 210, 'BTD-4432', 'Topical antiseptic for minor cuts and wounds.'],
  ['Human Mixtard 30/70 Injection', 'Human Insulin (30% soluble + 70% isophane)', 'Abbott India', 'Antidiabetics', 'Injection', '10ml Vial', 148, 190, 60, 'HMI-7721', 'Insulin injection used for diabetes management as prescribed.'],
  ['Otrivin Nasal Drops', 'Xylometazoline (0.1% w/v)', 'GlaxoSmithKline', 'Respiratory & Anti-Allergics', 'Drops', '10ml Bottle', 86, 108, 18, 'OTR-3399', 'Nasal decongestant drops for short-term relief of blocked nose.'],
  ['Combiflam Tablet', 'Ibuprofen (400mg) + Paracetamol (325mg)', 'Sanofi India', 'Analgesics, NSAIDs & Pain Relief', 'Tablet', '20 Tablets Strip', 36, 48, 350, 'CBF-5120', 'Used for pain, fever and inflammation.'],
];

const USERS = [
  {
    role: 'admin',
    name: 'Sakthimurugan Admin',
    businessName: '',
    email: 'admin@sakthimurugan.in',
    phone: '9994446994',
    password: 'Admin@123',
    status: 'approved',
  },
  {
    role: 'staff',
    name: 'Dispatch Desk',
    businessName: 'Sakthimurugan Medical Agency',
    email: 'staff@sakthimurugan.in',
    phone: '9865730150',
    password: 'Staff@123',
    status: 'approved',
  },
  {
    role: 'client',
    name: 'K. Murugan',
    businessName: 'Murugan Super Speciality Pharmacy',
    email: 'client@muruganpharmacy.in',
    phone: '9843012345',
    password: 'Client@123',
    gstin: '33ABCDE1234F1Z5',
    drugLicense: 'TN/ERD/20B/1042',
    address: '142, Perundurai Main Road, Opp. Government Hospital, Erode',
    region: 'Erode',
    pincode: '638001',
    status: 'approved',
  },
  {
    role: 'client',
    name: 'S. Priya',
    businessName: 'Erode Care Pharmacy',
    email: 'newclient@erodecare.in',
    phone: '9842098765',
    password: 'Client@123',
    gstin: '33AACCE5678K1Z2',
    drugLicense: 'TN/ERD/20B/1187',
    address: '18, Brough Road, Erode',
    region: 'Erode',
    pincode: '638001',
    status: 'pending',
  },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const hoursAgo = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000);

function stamp(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

async function createSeedOrder({ reference, invoiceNumber, client, medicinesByName, lines, createdAt, history, deliveryDetails, stockDeducted }) {
  const items = lines.map(([name, quantity]) => {
    const med = medicinesByName.get(name);
    if (!med) throw new Error(`Seed order references unknown medicine: ${name}`);
    const lineTotal = round2(med.wholesaleRate * quantity);
    return {
      medicine: med._id,
      name: med.brandName,
      salt: med.salt,
      manufacturer: med.manufacturer,
      dosageForm: med.dosageForm,
      packSize: med.packSize,
      batchNumber: med.batchNumber,
      wholesaleRate: med.wholesaleRate,
      mrp: med.mrp,
      gstRate: GST_RATE,
      quantity,
      lineTotal,
    };
  });
  const subtotal = round2(items.reduce((sum, i) => sum + i.lineTotal, 0));
  const gstAmount = round2(items.reduce((sum, i) => sum + round2((i.lineTotal * GST_RATE) / 100), 0));
  const total = round2(subtotal + gstAmount);

  await Order.create({
    reference,
    invoiceNumber,
    client,
    items,
    subtotal,
    gstAmount,
    total,
    delivery: {
      region: 'Erode',
      pincode: '638001',
      address: '142, Perundurai Main Road, Opp. Government Hospital, Erode',
      contactName: 'K. Murugan',
      phone: '9843012345',
      notes: '',
    },
    status: history[history.length - 1].status,
    statusHistory: history,
    deliveryDetails: deliveryDetails || { assignedTo: '', vehicle: '', phone: '' },
    stockDeducted: Boolean(stockDeducted),
    createdAt,
    updatedAt: history[history.length - 1].at,
  });
}

/* ------------------------------------------------------------------ */
/* Seed                                                                */
/* ------------------------------------------------------------------ */

const toMedicineDocs = (specs) =>
  specs.map(([brandName, salt, manufacturer, category, dosageForm, packSize, wholesaleRate, mrp, stock, batchNumber, description]) => ({
    brandName,
    salt,
    manufacturer,
    category,
    dosageForm,
    packSize,
    wholesaleRate,
    mrp,
    stock,
    batchNumber,
    description,
  }));

const toAreaDocs = (areas) =>
  areas.map((area) => ({
    ...area,
    active: true,
    pincodes: area.pincodes.map((code) => ({ code, active: true })),
  }));

/**
 * Inserts catalogue data — the medicine list and service areas — into any
 * database, skipping records that already exist (matched case-insensitively
 * by brand / area name). Unlike seedDatabase it never creates users or orders,
 * so it is safe to run against a live database that already holds real data.
 * Used by `npm run seed-data`.
 */
export async function seedCatalogData() {
  const existingBrands = new Set(
    (await Medicine.find({}).select('brandName -_id').lean()).map((doc) => String(doc.brandName).toLowerCase())
  );
  const missingMedicines = MEDICINES.filter(([brandName]) => !existingBrands.has(String(brandName).toLowerCase()));

  const existingAreaNames = new Set(
    (await ServiceArea.find({}).select('name -_id').lean()).map((doc) => String(doc.name).toLowerCase())
  );
  const missingAreas = AREAS.filter((area) => !existingAreaNames.has(area.name.toLowerCase()));

  if (missingMedicines.length > 0) await Medicine.insertMany(toMedicineDocs(missingMedicines));
  if (missingAreas.length > 0) await ServiceArea.insertMany(toAreaDocs(missingAreas));

  return { medicines: missingMedicines.length, areas: missingAreas.length };
}

export async function seedDatabase() {
  // A seed that stopped halfway (crash, duplicate key) must not run again, so the
  // guard looks at every seeded collection — not just the accounts.
  const [users, orders, medicines, areas] = await Promise.all([
    User.countDocuments({}),
    Order.countDocuments({}),
    Medicine.countDocuments({}),
    ServiceArea.countDocuments({}),
  ]);
  if (users || orders || medicines || areas) {
    console.log('[seed] Database already contains data — skipping seed');
    if (!users) {
      console.warn(
        '[seed] WARNING: the database holds catalogue data but no accounts, so there is nothing to sign in with. ' +
          'For the local demo, stop the API and delete the demo data folder to seed it again.'
      );
    }
    return false;
  }

  // Service areas + pincodes
  await ServiceArea.insertMany(toAreaDocs(AREAS));

  // Medicines
  const medicineDocs = await Medicine.insertMany(toMedicineDocs(MEDICINES));
  const medicinesByName = new Map(medicineDocs.map((m) => [m.brandName, m]));

  // Users
  const usersByEmail = new Map();
  for (const spec of USERS) {
    const { password, ...fields } = spec;
    const user = new User(fields);
    await user.setPassword(password);
    await user.save();
    usersByEmail.set(user.email, user);
  }
  const client = usersByEmail.get('client@muruganpharmacy.in');

  // Sample orders (dates spread across the past few days)
  const day = 24;
  const order1Created = hoursAgo(4 * day);
  await createSeedOrder({
    reference: `SMA-${stamp(order1Created)}-1042`,
    invoiceNumber: 'INV-SMA-26-48120',
    client,
    medicinesByName,
    lines: [
      ['Dolo 650 Tablet', 4],
      ['Montair-LC Tablet', 2],
      ['Becadexamin Softgel Capsule', 2],
    ],
    createdAt: order1Created,
    stockDeducted: true,
    history: [
      { status: 'Pending', at: order1Created, note: 'Order placed by client and waiting for confirmation', byRole: 'client' },
      { status: 'Confirmed', at: hoursAgo(4 * day - 3), note: 'Stock verified and order confirmed', byRole: 'admin' },
      { status: 'Processing', at: hoursAgo(3 * day), note: 'Order packed at the Erode dispatch hub', byRole: 'staff' },
      { status: 'Dispatched', at: hoursAgo(3 * day - 6), note: 'Handed over to the Erode delivery route', byRole: 'staff' },
      { status: 'Delivered', at: hoursAgo(2 * day), note: 'Delivered to the client', byRole: 'staff' },
    ],
    deliveryDetails: { assignedTo: 'Karthik R.', vehicle: 'TN 33 AB 4521', phone: '9865730150' },
  });

  const order2Created = hoursAgo(26);
  await createSeedOrder({
    reference: `SMA-${stamp(order2Created)}-2310`,
    invoiceNumber: 'INV-SMA-26-50217',
    client,
    medicinesByName,
    lines: [
      ['Pan-D Capsule', 2],
      ['Shelcal 500 Tablet', 3],
    ],
    createdAt: order2Created,
    stockDeducted: true,
    history: [
      { status: 'Pending', at: order2Created, note: 'Order placed by client and waiting for confirmation', byRole: 'client' },
      { status: 'Confirmed', at: hoursAgo(25), note: 'Stock verified and order confirmed', byRole: 'admin' },
      { status: 'Processing', at: hoursAgo(21), note: 'Order packed at the Erode dispatch hub', byRole: 'staff' },
      { status: 'Dispatched', at: hoursAgo(6), note: 'Out for delivery on the Erode route', byRole: 'staff' },
    ],
    deliveryDetails: { assignedTo: 'Karthik R.', vehicle: 'TN 33 AB 4521', phone: '9865730150' },
  });

  const order3Created = hoursAgo(2);
  await createSeedOrder({
    reference: `SMA-${stamp(order3Created)}-0427`,
    invoiceNumber: 'INV-SMA-26-51864',
    client,
    medicinesByName,
    lines: [
      ['Cetzine Tablet', 5],
      ['Azithral 500 Tablet', 1],
    ],
    createdAt: order3Created,
    stockDeducted: false,
    history: [
      { status: 'Pending', at: order3Created, note: 'Order placed by client and waiting for confirmation', byRole: 'client' },
    ],
  });

  console.log(`[seed] Seeded ${AREAS.length} service areas, ${medicineDocs.length} medicines, ${USERS.length} users and 3 sample orders`);
  return true;
}

/**
 * Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD.
 * Used with a real MongoDB database — no demo users, medicines, areas or orders are inserted.
 */
/**
 * Creates the first staff (wholesale desk) account from STAFF_EMAIL / STAFF_PASSWORD.
 * Staff accounts are otherwise only inserted by the in-memory demo seed, so a real
 * MongoDB database has no way to sign in as staff without this bootstrap.
 */
export async function bootstrapStaff() {
  const existingStaff = await User.countDocuments({ role: 'staff' });
  if (existingStaff > 0) {
    console.log('[bootstrap] Staff account already exists — skipping');
    return false;
  }

  const email = String(process.env.STAFF_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.STAFF_PASSWORD || '');
  if (!email || !password) {
    console.log(
      '[bootstrap] No staff account yet. Set STAFF_EMAIL and STAFF_PASSWORD in server/.env (or run `npm run create-staff`) to create one.'
    );
    return false;
  }
  if (!isValidEmail(email)) {
    throw new Error('STAFF_EMAIL must be a valid email address.');
  }
  if (password.length < 8) {
    throw new Error('STAFF_PASSWORD must be at least 8 characters.');
  }

  const clash = await User.findOne({ email });
  if (clash) {
    throw new Error(`STAFF_EMAIL ${email} is already used by a ${clash.role} account.`);
  }

  const staff = new User({
    role: 'staff',
    name: String(process.env.STAFF_NAME || '').trim() || 'Dispatch Desk',
    email,
    phone: String(process.env.STAFF_PHONE || '').trim(),
    status: 'approved',
  });
  await staff.setPassword(password);
  await staff.save();
  console.log(`[bootstrap] Created staff account ${email}`);
  return true;
}

export async function bootstrapAdmin() {
  const existingAdmins = await User.countDocuments({ role: 'admin' });
  if (existingAdmins > 0) {
    console.log('[bootstrap] Administrator account already exists — skipping');
    return false;
  }

  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (!email || !password) {
    console.warn(
      '[bootstrap] No administrator exists yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env, then restart (or run `npm run create-admin`).'
    );
    return false;
  }
  if (!isValidEmail(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address.');
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
  }

  const clash = await User.findOne({ email });
  if (clash) {
    throw new Error(`ADMIN_EMAIL ${email} is already used by a ${clash.role} account.`);
  }

  const admin = new User({
    role: 'admin',
    name: String(process.env.ADMIN_NAME || '').trim() || 'Administrator',
    email,
    phone: String(process.env.ADMIN_PHONE || '').trim(),
    status: 'approved',
  });
  await admin.setPassword(password);
  await admin.save();
  console.log(`[bootstrap] Created administrator account ${email}`);
  return true;
}
