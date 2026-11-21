import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

const SUPABASE_URL = 'https://duvextmdokvbwbirzpua.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_9QHODrht1B-ZDx_uieJaKQ_bcAlFWB6';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const dataFile = path.join(process.cwd(), 'data', 'article_views.json');
const raw = fs.readFileSync(dataFile, 'utf8');
const data = JSON.parse(raw);

console.log(`Found ${Object.keys(data).length} articles in data/article_views.json to sync...`);

async function sync() {
  const rows = Object.entries(data).map(([slug, count]) => ({
    slug: slug.toLowerCase(),
    view_count: Number(count),
    last_viewed_at: new Date().toISOString(),
  }));

  let success = 0;
  let failed = 0;

  for (const row of rows) {
    // Check if exists
    const { data: existing, error: findError } = await supabase
      .from('article_views')
      .select('id, view_count')
      .eq('slug', row.slug)
      .maybeSingle();

    if (existing) {
      const maxCount = Math.max(existing.view_count || 0, row.view_count);
      const { error: updateError } = await supabase
        .from('article_views')
        .update({ view_count: maxCount, last_viewed_at: new Date().toISOString() })
        .eq('id', existing.id);

      if (!updateError) success++;
      else {
        console.warn(`Failed update for ${row.slug}:`, updateError.message);
        failed++;
      }
    } else {
      const { error: insertError } = await supabase
        .from('article_views')
        .insert(row);

      if (!insertError) success++;
      else {
        console.warn(`Failed insert for ${row.slug}:`, insertError.message);
        failed++;
      }
    }
  }

  console.log(`Sync completed! Success: ${success}, Failed: ${failed}`);
}

sync().catch(console.error);
