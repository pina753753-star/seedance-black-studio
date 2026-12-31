const { createClient } = require('@supabase/supabase-js');
const {MODEL:SEEDANCE26_MODEL,FLASH_MODEL,HAPPYWAN_MODEL,LEGACY_FILTER}=require('./_lib/seedance26-reconcile');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://jflpjsdjmlkmkqfahxwy.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function serviceClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
}

function bearerToken(req) {
  const auth = String(req.headers?.authorization || req.headers?.Authorization || '');
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return '';
}

async function getUserFromToken(token) {
  if (!token) return null;
  const db = serviceClient();
  if (!db) return null;
  try {
    const { data, error } = await db.auth.getUser(token);
    if (error || !data?.user) return null;
    return data.user;
  } catch (_) {
    return null;
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const token = bearerToken(req);
  const user = await getUserFromToken(token);
  if (!user) return res.status(401).json({ ok: false, error: 'Unauthorized' });

  const db = serviceClient();
  if (!db) return res.status(500).json({ ok: false, error: 'Missing Supabase configuration' });

  try {
    const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24時間以上前のタスクは古いとみなす
    const cutoffIso = new Date(Date.now() - MAX_AGE_MS).toISOString();

    // 24時間以上 pending / processing のままのタスクは expired にして以後返さない
    try {
      await db
        .from('generation_tasks')
        .update({ status: 'expired', updated_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .or(LEGACY_FILTER)
        .in('status', ['queued', 'processing'])
        .lt('created_at', cutoffIso);
    } catch (_) { /* expiry cleanup is best-effort */ }

    const { data, error } = await db
      .from('generation_tasks')
      .select('id,mode,model,prompt,resolution,duration_seconds,aspect_ratio,status,api_task_id,polling_url,api_provider,created_at,settings')
      .eq('user_id', user.id)
      .in('status', ['queued', 'processing'])
      // Keep unresolved 2.6 visible; the new authenticated task-status/UI still needs integration.
      .or('created_at.gte.'+cutoffIso+',model.eq."'+SEEDANCE26_MODEL+'",model.eq."'+FLASH_MODEL+'",model.eq."'+HAPPYWAN_MODEL+'"')
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) return res.status(500).json({ ok: false, error: error.message });
    const tasks = (data || []).map((task) => {
      const { settings, ...publicTask } = task;
      return {
        ...publicTask,
        dance_method: settings?.dance_method === 'kling_v3_motion_control' ? 'kling_v3_motion_control' : '',
        provider_model: task.api_provider === 'wavespeed' && settings?.dance_method === 'kling_v3_motion_control' && settings?.provider_model === 'kwaivgi/kling-v3.0-pro/motion-control' ? 'kwaivgi/kling-v3.0-pro/motion-control' : '',
        ui_mode: settings?.ui_origin === 'storyboard' ? 'storyboard' : task.mode
      };
    });
    return res.status(200).json({ ok: true, tasks });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Unknown error' });
  }
};
