/**
 * Seed script: Generates 14 days of test data in Supabase.
 * Usage: npm run seed
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL in .env.local
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';

// Load environment variables from .env.local
config({ path: path.resolve(__dirname, '../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local'
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const TEST_EMAIL = 'testuser@nutrimind.dev';
const TEST_PASSWORD = 'TestPassword123!';

// Realistic meal templates
const MEAL_TEMPLATES = [
  {
    raw_text_input: 'Oatmeal with banana and honey',
    ingredients_analyzed: [
      { name: 'Oatmeal', weight_g: 80 },
      { name: 'Banana', weight_g: 120 },
      { name: 'Honey', weight_g: 15 },
    ],
    nutrients_total: {
      ENERC_KCAL: { quantity: 410, unit: 'kcal' },
      PROCNT: { quantity: 12, unit: 'g' },
      FAT: { quantity: 7, unit: 'g' },
      CHOCDF: { quantity: 78, unit: 'g' },
      FIBTG: { quantity: 6, unit: 'g' },
    },
  },
  {
    raw_text_input: 'Scrambled eggs with toast',
    ingredients_analyzed: [
      { name: 'Eggs', weight_g: 150 },
      { name: 'Whole wheat toast', weight_g: 60 },
      { name: 'Butter', weight_g: 10 },
    ],
    nutrients_total: {
      ENERC_KCAL: { quantity: 380, unit: 'kcal' },
      PROCNT: { quantity: 22, unit: 'g' },
      FAT: { quantity: 20, unit: 'g' },
      CHOCDF: { quantity: 28, unit: 'g' },
      FIBTG: { quantity: 3, unit: 'g' },
    },
  },
  {
    raw_text_input: 'Chicken salad with avocado',
    ingredients_analyzed: [
      { name: 'Grilled chicken breast', weight_g: 150 },
      { name: 'Mixed greens', weight_g: 100 },
      { name: 'Avocado', weight_g: 80 },
      { name: 'Olive oil dressing', weight_g: 15 },
    ],
    nutrients_total: {
      ENERC_KCAL: { quantity: 520, unit: 'kcal' },
      PROCNT: { quantity: 42, unit: 'g' },
      FAT: { quantity: 28, unit: 'g' },
      CHOCDF: { quantity: 12, unit: 'g' },
      FIBTG: { quantity: 8, unit: 'g' },
    },
  },
  {
    raw_text_input: 'Pasta with tomato sauce and parmesan',
    ingredients_analyzed: [
      { name: 'Spaghetti', weight_g: 120 },
      { name: 'Tomato sauce', weight_g: 150 },
      { name: 'Parmesan', weight_g: 20 },
    ],
    nutrients_total: {
      ENERC_KCAL: { quantity: 580, unit: 'kcal' },
      PROCNT: { quantity: 20, unit: 'g' },
      FAT: { quantity: 12, unit: 'g' },
      CHOCDF: { quantity: 95, unit: 'g' },
      FIBTG: { quantity: 5, unit: 'g' },
    },
  },
  {
    raw_text_input: 'Salmon with rice and broccoli',
    ingredients_analyzed: [
      { name: 'Salmon fillet', weight_g: 180 },
      { name: 'Brown rice', weight_g: 150 },
      { name: 'Broccoli', weight_g: 100 },
    ],
    nutrients_total: {
      ENERC_KCAL: { quantity: 650, unit: 'kcal' },
      PROCNT: { quantity: 45, unit: 'g' },
      FAT: { quantity: 22, unit: 'g' },
      CHOCDF: { quantity: 65, unit: 'g' },
      FIBTG: { quantity: 7, unit: 'g' },
    },
  },
  {
    raw_text_input: 'Greek yogurt with berries and granola',
    ingredients_analyzed: [
      { name: 'Greek yogurt', weight_g: 200 },
      { name: 'Mixed berries', weight_g: 80 },
      { name: 'Granola', weight_g: 40 },
    ],
    nutrients_total: {
      ENERC_KCAL: { quantity: 340, unit: 'kcal' },
      PROCNT: { quantity: 20, unit: 'g' },
      FAT: { quantity: 10, unit: 'g' },
      CHOCDF: { quantity: 42, unit: 'g' },
      FIBTG: { quantity: 4, unit: 'g' },
    },
  },
];

const WELLBEING_NOTES = [
  'Feeling energetic and focused',
  'Slightly bloated after meal',
  'Good energy, no complaints',
  'Feeling a bit tired',
  'Great mood, productive day',
  'Mild food coma',
  null,
];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function seed() {
  console.log('Starting seed...');

  // 1. Create or find test user via Supabase Auth
  let userId: string;

  const { data: existingUsers } = await supabase.auth.admin.listUsers();
  const existing = existingUsers?.users.find((u) => u.email === TEST_EMAIL);

  if (existing) {
    userId = existing.id;
    console.log(`Found existing test user: ${userId}`);
  } else {
    const { data: newUser, error: authError } =
      await supabase.auth.admin.createUser({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        email_confirm: true,
      });

    if (authError || !newUser.user) {
      console.error('Failed to create auth user:', authError?.message);
      process.exit(1);
    }

    userId = newUser.user.id;
    console.log(`Created test user: ${userId}`);
  }

  // 2. Upsert user profile
  const { error: profileError } = await supabase.from('users').upsert(
    {
      id: userId,
      age: 30,
      gender: 'male',
      height_cm: 180,
      weight_kg: 80,
      activity_level_pal: 1.55,
      diet_type: 'omnivore',
      allergies_exclusions: [],
      primary_goals: ['muscle_building', 'energy'],
      current_challenges: ['food_coma'],
      tracking_trigger_preference: { type: 'event_based' },
      current_supplements: ['Vitamin D'],
      liability_accepted: true,
      privacy_accepted: true,
      bmr_kcal: 1780,
      tdee_kcal: 2759,
    },
    { onConflict: 'id' }
  );

  if (profileError) {
    console.error('Failed to upsert user profile:', profileError.message);
    process.exit(1);
  }
  console.log('User profile upserted.');

  // 3. Generate 14 days of meals and wellbeing scores
  const now = new Date();
  let mealCount = 0;
  let wellbeingCount = 0;

  for (let dayOffset = 13; dayOffset >= 0; dayOffset--) {
    const day = new Date(now);
    day.setDate(day.getDate() - dayOffset);

    const mealsPerDay = randomInt(2, 3);
    const mealHours = mealsPerDay === 2 ? [8, 18] : [8, 13, 19];

    for (let m = 0; m < mealsPerDay; m++) {
      const mealTime = new Date(day);
      mealTime.setHours(mealHours[m], randomInt(0, 45), 0, 0);

      const template = pickRandom(MEAL_TEMPLATES);

      const { data: mealData, error: mealError } = await supabase
        .from('meals')
        .insert({
          user_id: userId,
          image_url: null,
          raw_text_input: template.raw_text_input,
          ingredients_analyzed: template.ingredients_analyzed,
          nutrients_total: template.nutrients_total,
          created_at: mealTime.toISOString(),
        })
        .select('id')
        .single();

      if (mealError) {
        console.error('Failed to insert meal:', mealError.message);
        continue;
      }

      mealCount++;

      // Insert wellbeing score for this meal (with some variance)
      const score = randomInt(3, 10);
      const note = pickRandom(WELLBEING_NOTES);

      const wellbeingTime = new Date(mealTime);
      wellbeingTime.setMinutes(wellbeingTime.getMinutes() + randomInt(30, 90));

      const { error: wbError } = await supabase.from('well_being').insert({
        user_id: userId,
        meal_id: mealData.id,
        score,
        qualitative_note: note,
        created_at: wellbeingTime.toISOString(),
      });

      if (wbError) {
        console.error('Failed to insert wellbeing:', wbError.message);
        continue;
      }

      wellbeingCount++;
    }
  }

  console.log(
    `Seed complete: ${mealCount} meals, ${wellbeingCount} wellbeing entries over 14 days.`
  );
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
