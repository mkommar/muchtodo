import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');
  
  // Create default settings
  await prisma.settings.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      availabilityWindows: JSON.stringify([
        { start: '09:00', end: '12:00' },
        { start: '13:00', end: '17:30' },
      ]),
      peakEnergyTime: 'morning',
      shortBreakMins: 10,
      longBreakMins: 30,
      workBlockMaxMins: 60,
      defaultMode: 'gentle',
      gentleBufferMins: 10,
      sprintBufferMins: 5,
      contextSwitchPenalty: 1.0,
    },
    update: {},
  });
  
  console.log('✅ Created default settings');
  
  // Create sample tasks
  const tasks = [
    {
      title: 'Review quarterly report',
      durationMins: 45,
      energy: 'high',
      priority: 4,
      category: 'work',
      aversion: 3,
      canSplit: false,
      deadline: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
    },
    {
      title: 'Respond to emails',
      durationMins: 30,
      energy: 'low',
      priority: 3,
      category: 'work',
      aversion: 2,
      canSplit: true,
      minChunkMins: 10,
    },
    {
      title: 'Workout - 30 min cardio',
      durationMins: 30,
      energy: 'high',
      priority: 4,
      category: 'health',
      aversion: 2,
      canSplit: false,
    },
    {
      title: 'Learn TypeScript generics',
      durationMins: 60,
      energy: 'high',
      priority: 2,
      category: 'learning',
      aversion: 1,
      canSplit: true,
      minChunkMins: 20,
    },
    {
      title: 'Clean kitchen',
      durationMins: 25,
      energy: 'med',
      priority: 3,
      category: 'personal',
      aversion: 4,
      canSplit: false,
    },
    {
      title: 'Prepare presentation slides',
      durationMins: 90,
      energy: 'high',
      priority: 5,
      category: 'work',
      aversion: 4,
      canSplit: true,
      minChunkMins: 30,
      deadline: new Date(Date.now() + 48 * 60 * 60 * 1000), // Day after tomorrow
    },
    {
      title: 'Call mom',
      durationMins: 20,
      energy: 'low',
      priority: 3,
      category: 'social',
      aversion: 1,
      canSplit: false,
    },
    {
      title: 'Organize desk',
      durationMins: 15,
      energy: 'low',
      priority: 2,
      category: 'personal',
      aversion: 2,
      canSplit: false,
    },
    {
      title: 'Review pull requests',
      durationMins: 40,
      energy: 'med',
      priority: 4,
      category: 'work',
      aversion: 2,
      canSplit: true,
      minChunkMins: 15,
    },
    {
      title: 'Meditate',
      durationMins: 15,
      energy: 'low',
      priority: 3,
      category: 'health',
      aversion: 1,
      canSplit: false,
      isRecurring: true,
      recurrenceRule: 'daily',
    },
    {
      title: 'Write blog post draft',
      durationMins: 120,
      energy: 'high',
      priority: 2,
      category: 'creative',
      aversion: 3,
      canSplit: true,
      minChunkMins: 30,
    },
    {
      title: 'Pay bills',
      durationMins: 15,
      energy: 'low',
      priority: 5,
      category: 'admin',
      aversion: 4,
      canSplit: false,
      deadline: new Date(Date.now() + 72 * 60 * 60 * 1000), // 3 days
    },
  ];
  
  for (const task of tasks) {
    await prisma.task.create({
      data: {
        title: task.title,
        durationMins: task.durationMins,
        energy: task.energy || 'med',
        priority: task.priority || 3,
        category: task.category || 'general',
        aversion: task.aversion || 1,
        canSplit: task.canSplit || false,
        minChunkMins: task.minChunkMins || 15,
        deadline: task.deadline || null,
        isRecurring: task.isRecurring || false,
        recurrenceRule: task.recurrenceRule || null,
      },
    });
  }
  
  console.log(`✅ Created ${tasks.length} sample tasks`);
  
  // Create now session
  await prisma.nowSession.upsert({
    where: { id: 'current' },
    create: { id: 'current' },
    update: {},
  });
  
  console.log('✅ Created now session');
  
  console.log('🎉 Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
