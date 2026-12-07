const express = require('express');
const { supabase } = require('../config/supabase');
const { authenticateFirebaseToken } = require('../middleware/auth');

const router = express.Router();

// Sync Firebase Google user with Supabase users table on sign-in / sign-up
router.post('/sync', authenticateFirebaseToken, async (req, res) => {
  const { uid, email, name, picture } = req.user;

  try {
    const { data, error } = await supabase
      .from('users')
      .upsert(
        {
          id: uid,
          email,
          full_name: name,
          avatar_url: picture,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (error) {
      console.error('Supabase user sync error:', error.message);
      return res.status(500).json({ error: 'Failed to sync user profile' });
    }

    return res.json({ user: data });
  } catch (err) {
    console.error('Unexpected error in /api/auth/sync:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current authenticated user profile
router.get('/me', authenticateFirebaseToken, async (req, res) => {
  const { uid } = req.user;

  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (error) {
      console.error('Supabase fetch user error:', error.message);
      return res.status(500).json({ error: 'Failed to fetch user profile' });
    }

    return res.json({ user: data || req.user });
  } catch (err) {
    console.error('Unexpected error in /api/auth/me:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
