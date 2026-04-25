const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding ChainWise database...');

  // Create demo organization
  const org = await prisma.organization.upsert({
    where: { id: 'demo-org-001' },
    update: {},
    create: {
      id: 'demo-org-001',
      name: 'Demo Brand Co.',
      industry: 'Fashion & Apparel',
      annualGmv: 50000000,
      plan: 'GROWTH',
      planExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
  });

  // Create demo user
  const passwordHash = await bcrypt.hash('demo1234', 12);
  const user = await prisma.user.upsert({
    where: { email: 'demo@chainwise.in' },
    update: {},
    create: {
      email: 'demo@chainwise.in',
      passwordHash,
      name: 'Arjun Brand',
      role: 'OWNER',
      orgId: org.id,
    },
  });

  // Create demo vendors
  const vendors = await Promise.all([
    prisma.vendor.create({ data: { name: 'Texcraft Fabrics', type: 'MANUFACTURER', city: 'Surat', orgId: org.id } }),
    prisma.vendor.create({ data: { name: 'SkyWing Logistics', type: 'LOGISTICS_3PL', city: 'Mumbai', orgId: org.id } }),
    prisma.vendor.create({ data: { name: 'Printwell Co.', type: 'PACKAGING', city: 'Mumbai', orgId: org.id } }),
    prisma.vendor.create({ data: { name: 'Stitchcraft India', type: 'MANUFACTURER', city: 'Tiruppur', orgId: org.id } }),
  ]);

  // Score vendors
  await Promise.all([
    prisma.vendorScore.create({ data: { vendorId: vendors[0].id, qualityScore: 88, leadTimeScore: 62, pricingScore: 78, reliabilityScore: 65, overallScore: 73.25 } }),
    prisma.vendorScore.create({ data: { vendorId: vendors[1].id, qualityScore: 91, leadTimeScore: 89, pricingScore: 70, reliabilityScore: 93, overallScore: 85.75 } }),
    prisma.vendorScore.create({ data: { vendorId: vendors[2].id, qualityScore: 55, leadTimeScore: 80, pricingScore: 85, reliabilityScore: 67, overallScore: 71.75 } }),
    prisma.vendorScore.create({ data: { vendorId: vendors[3].id, qualityScore: 96, leadTimeScore: 82, pricingScore: 72, reliabilityScore: 90, overallScore: 85 } }),
  ]);

  // Create SKUs
  const skus = await Promise.all([
    prisma.sKU.create({ data: { sku: 'SKU-042', name: 'Classic Tee — Black L', category: 'Tops', costPrice: 280, sellingPrice: 799, reorderPoint: 50, orgId: org.id } }),
    prisma.sKU.create({ data: { sku: 'SKU-108', name: 'Cargo Jogger — Navy M', category: 'Bottoms', costPrice: 450, sellingPrice: 1299, reorderPoint: 40, orgId: org.id } }),
    prisma.sKU.create({ data: { sku: 'SKU-019', name: 'Polo Shirt — White XL', category: 'Tops', costPrice: 320, sellingPrice: 899, reorderPoint: 30, orgId: org.id } }),
    prisma.sKU.create({ data: { sku: 'SKU-156', name: 'Hoodie — Olive M', category: 'Outerwear', costPrice: 620, sellingPrice: 1799, reorderPoint: 35, orgId: org.id } }),
  ]);

  // Create inventory
  await Promise.all([
    prisma.inventory.create({ data: { skuId: skus[0].id, quantity: 12, warehouseName: 'Mumbai Hub', daysOfCover: 3, fillRate: 31, orgId: org.id } }),
    prisma.inventory.create({ data: { skuId: skus[1].id, quantity: 87, warehouseName: 'Mumbai Hub', daysOfCover: 18, fillRate: 94, orgId: org.id } }),
    prisma.inventory.create({ data: { skuId: skus[2].id, quantity: 210, warehouseName: 'Delhi Hub', daysOfCover: 94, fillRate: 100, orgId: org.id } }),
    prisma.inventory.create({ data: { skuId: skus[3].id, quantity: 180, warehouseName: 'Mumbai Hub', daysOfCover: 32, fillRate: 98, orgId: org.id } }),
  ]);

  // Cost report
  await prisma.costReport.create({
    data: {
      orgId: org.id, month: 4, year: 2025,
      lastMileCost: 176000, warehousingCost: 118000, returnsCost: 76000, packagingCost: 50000, totalCost: 420000,
      savingsIdentified: 140000,
      leakageItems: [
        { name: 'Last-mile rate above benchmark', amount: 42000 },
        { name: 'Overpackaging DIM weight', amount: 28000 },
        { name: 'Returns SLA penalties', amount: 36000 },
        { name: 'Dead stock carrying cost', amount: 34000 },
      ],
    },
  });

  console.log('✅ Seed complete!');
  console.log('   Demo login: demo@chainwise.in / demo1234');
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
