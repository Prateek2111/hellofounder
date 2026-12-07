const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const { supabase } = require('../config/supabase');
const { authenticateFirebaseToken } = require('../middleware/auth');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      /\.pdf$/i.test(file.originalname || '');
    if (!isPdf) {
      return cb(new Error('Only PDF resumes are allowed.'));
    }
    cb(null, true);
  },
});

router.use(authenticateFirebaseToken);

// Get the authenticated user's background profile
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', req.user.uid)
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ profile: data || null });
  } catch (err) {
    console.error('Error fetching profile:', err);
    return res.status(500).json({ error: 'Failed to load profile' });
  }
});

// Upload PDF resume to Cloudinary and save resume_url in Supabase
router.post('/upload-resume', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select a PDF file to upload.' });
  }

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const uploadPreset = (process.env.CLOUDINARY_UPLOAD_PRESET || '').trim();

  if (!cloudName || (!uploadPreset && (!apiKey || !apiSecret))) {
    return res.status(500).json({
      error:
        'Cloudinary is not configured on the server. Set CLOUDINARY_CLOUD_NAME and either CLOUDINARY_API_KEY/CLOUDINARY_API_SECRET or CLOUDINARY_UPLOAD_PRESET in backend/.env.',
    });
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'hellofounder_resumes';
    const publicId = `${req.user.uid}_${timestamp}.pdf`;

    const formData = new FormData();
    const blob = new Blob([req.file.buffer], { type: 'application/pdf' });
    formData.append('file', blob, req.file.originalname || 'resume.pdf');
    formData.append('folder', folder);
    formData.append('public_id', publicId);

    if (apiKey && apiSecret) {
      const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
      const signature = crypto
        .createHash('sha1')
        .update(paramsToSign)
        .digest('hex');

      formData.append('api_key', apiKey);
      formData.append('timestamp', String(timestamp));
      formData.append('signature', signature);
    } else {
      formData.append('upload_preset', uploadPreset);
    }

    const cloudinaryRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/raw/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    const cloudData = await cloudinaryRes.json().catch(() => ({}));

    if (!cloudinaryRes.ok || !cloudData.secure_url) {
      return res.status(502).json({
        error:
          cloudData?.error?.message ||
          'Failed to upload PDF resume to Cloudinary.',
      });
    }

    const { error: dbError } = await supabase.from('profiles').upsert(
      {
        user_id: req.user.uid,
        resume_url: cloudData.secure_url,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (dbError) {
      console.error('Failed to save resume_url in Supabase:', dbError.message);
    }

    return res.json({
      resumeUrl: cloudData.secure_url,
      publicId: cloudData.public_id,
      format: 'pdf',
    });
  } catch (err) {
    console.error('Error uploading resume to Cloudinary:', err);
    return res.status(500).json({ error: 'Failed to upload resume to Cloudinary.' });
  }
});

// Create or update the authenticated user's background profile
router.put('/', async (req, res) => {
  const payload = {
    user_id: req.user.uid,
    name: String(req.body.name ?? '').trim(),
    email: String(req.body.email ?? '').trim(),
    education: String(req.body.education ?? '').trim(),
    companies: String(req.body.companies ?? '').trim(),
    skills: String(req.body.skills ?? '').trim(),
    interests: String(req.body.interests ?? '').trim(),
    goal: String(req.body.goal ?? '').trim(),
    updated_at: new Date().toISOString(),
  };

  if (typeof req.body.resume_url === 'string' && req.body.resume_url.trim()) {
    payload.resume_url = req.body.resume_url.trim();
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select()
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json({ profile: data });
  } catch (err) {
    console.error('Error saving profile:', err);
    return res.status(500).json({ error: 'Failed to save profile' });
  }
});

module.exports = router;
