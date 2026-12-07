const express = require('express');
const { supabase } = require('../config/supabase');
const { authenticateFirebaseToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateFirebaseToken);

// List all Indian startup founders from Supabase
router.get('/', async (_req, res) => {
  try {
    const { data, error } = await supabase
      .from('founders')
      .select('*')
      .order('company', { ascending: true });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    const founders = (data || []).map((row) => ({
      id: row.id,
      name: row.name,
      role: row.role,
      company: row.company,
      country: row.country || 'India',
      sector: row.sector,
      domain: row.domain,
      education: row.education || '',
      experience: row.experience || '',
      description: row.description || '',
      skills: Array.isArray(row.skills) ? row.skills : [],
      source: row.source || '',
      checkedAt: row.checked_at || '2026-12-06',
      photo: row.photo || undefined,
    }));

    return res.json({ founders });
  } catch (err) {
    console.error('Error fetching founders:', err);
    return res.status(500).json({ error: 'Failed to load founders' });
  }
});

module.exports = router;

