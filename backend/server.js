// server.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Import the connection POOL from database.js
const pool = require('./config/database'); // This is now a pool, not a single connection

const app = express();
const PORT = 3000;

// Email Configuration
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASSWORD = process.env.EMAIL_PASSWORD;
const EMAIL_HOST = process.env.EMAIL_HOST || 'smtp.gmail.com';
const EMAIL_PORT = process.env.EMAIL_PORT || 587;

// Initialize Email transporter
let emailTransporter = null;
let EMAIL_ENABLED = false;

try {
  if (EMAIL_USER && EMAIL_PASSWORD) {
    emailTransporter = nodemailer.createTransport({
      host: EMAIL_HOST,
      port: EMAIL_PORT,
      secure: false, // Use TLS
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASSWORD
      },
      tls: {
        rejectUnauthorized: false
      }
    });
    
    // Verify connection configuration
    emailTransporter.verify((error, success) => {
      if (error) {
        console.error('✗ Email configuration error:', error.message);
        EMAIL_ENABLED = false;
      } else {
        EMAIL_ENABLED = true;
        console.log('✓ Email service is ready to send messages');
      }
    });
  } else {
    console.log('✗ Email credentials missing in .env file');
  }
} catch (error) {
  console.error('✗ Failed to initialize email service:', error.message);
}

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));
app.use(express.static(path.join(__dirname, '../frontend')));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Create uploads folder if it doesn't exist
const fs = require('fs');
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
  console.log('Uploads folder created');
}

// Helper Functions
function generateVerificationCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function getEmailMessages(userName = '', code = '', amount = '', balance = '') {
  const styles = `
    <style>
      body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
      .container { max-width: 600px; margin: 0 auto; padding: 20px; }
      .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 10px 10px 0 0; text-align: center; }
      .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
      .code { font-size: 32px; font-weight: bold; color: #667eea; text-align: center; margin: 20px 0; padding: 15px; background: white; border-radius: 10px; border: 2px dashed #667eea; }
      .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; text-align: center; }
      .language-section { margin: 20px 0; padding: 15px; background: white; border-radius: 8px; border-left: 4px solid #667eea; }
      .language-title { font-weight: bold; color: #667eea; margin-bottom: 10px; }
      .btn { display: inline-block; padding: 12px 24px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; border-radius: 25px; margin: 10px 0; }
    </style>
  `;

  const baseHTML = (title, content) => `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
      ${styles}
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🏠 Real Estate Duhok</h1>
          <p>Your Trusted Real Estate Platform</p>
        </div>
        <div class="content">
          ${content}
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} Real Estate Duhok. All rights reserved.</p>
          <p>This email was sent automatically. Please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return {
    verification: baseHTML(
      'Email Verification - Real Estate Duhok',
      `
        <h2>Email Verification</h2>
        <p>Thank you for registering with Real Estate Duhok. Please use the following verification code to complete your registration:</p>
        
        <div class="code">${code}</div>
        
        <p>This code will expire in <strong>10 minutes</strong>. If you didn't request this verification, please ignore this email.</p>
        
        <div class="language-section">
          <div class="language-title">🌐 English:</div>
          <p>Your verification code for Real Estate Duhok is: <strong>${code}</strong>. This code will expire in 10 minutes.</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 العربية:</div>
          <p>كود التحقق لتطبيق عقارات دهوك هو: <strong>${code}</strong>. هذا الرمز سينتهي خلال 10 دقائق.</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 کوردی:</div>
          <p>کۆدی دڵنیاکەرەوە بۆ ئەپڵیکەیشنی خانووبەرەی دهوک: <strong>${code}</strong>. ئەم کۆدە لە ماوەی 10 خولەکدا کۆتایی دێت.</p>
        </div>
      `
    ),
    approval: baseHTML(
      'Account Approved - Real Estate Duhok',
      `
        <h2>🎉 Congratulations ${userName}!</h2>
        <p>Your Real Estate Duhok account has been <strong>approved</strong> by our administration team.</p>
        
        <p>You can now login to your account and start using all features of our platform:</p>
        <ul>
          <li>Browse properties</li>
          <li>Post your own properties</li>
          <li>Contact property owners</li>
          <li>Manage your profile</li>
        </ul>
        
        <a href="http://localhost:3000" class="btn">Login to Your Account</a>
        
        <div class="language-section">
          <div class="language-title">🌐 English:</div>
          <p>Congratulations ${userName}! Your Real Estate Duhok account has been approved. You can now login and start using all features. Welcome!</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 العربية:</div>
          <p>مبروك ${userName}! حسابك في تطبيق عقارات دهوك تمت الموافقة عليه. يمكنك الآن تسجيل الدخول والبدء في استخدام جميع الميزات. أهلا بك!</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 کوردی:</div>
          <p>پیرۆز بێت ${userName}! هەژماری تۆ لە ئەپڵیکەیشنی خانووبەرەی دهوک پەسەند کرا. ئێستا دەتوانیت چوونەژوورەوە بکەیت و دەست بکەیت بە بەکارهێنانی هەموو تایبەتمەندییەکان. بەخێربێیت!</p>
        </div>
      `
    ),
    rejection: baseHTML(
      'Registration Rejected - Real Estate Duhok',
      `
        <h2>⚠️ Registration Update</h2>
        <p>Dear ${userName},</p>
        <p>We regret to inform you that your registration for <strong>Real Estate Duhok</strong> has been <strong>rejected</strong> by our administration team.</p>
        
        <p>Possible reasons for rejection:</p>
        <ul>
          <li>Incomplete or unclear ID documentation</li>
          <li>Unverifiable personal information</li>
          <li>Other administrative reasons</li>
        </ul>
        
        <p>If you believe this was a mistake or need more information, please contact our support team.</p>
        
        <div class="language-section">
          <div class="language-title">🌐 English:</div>
          <p>Dear ${userName}, your registration for Real Estate Duhok has been rejected. Please contact support for more information.</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 العربية:</div>
          <p>عزيزي ${userName}، تم رفض تسجيلك في تطبيق عقارات دهوك. يرجى التواصل مع الدعم لمزيد من المعلومات.</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 کوردی:</div>
          <p>ڕێزدار ${userName}، تۆمارکردنی تۆ بۆ ئەپڵیکەیشنی خانووبەرەی دهوک ڕەتکرایەوە. تکایە پەیوەندی بکە بە پشتگیری بۆ زانیاری زیاتر.</p>
        </div>
      `
    ),
    recharge: baseHTML(
      'Balance Recharged - Real Estate Duhok',
      `
        <h2>💰 Account Recharge Confirmation</h2>
        <p>Dear ${userName},</p>
        <p>Your Real Estate Duhok account balance has been successfully recharged.</p>
        
        <div style="background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: white; padding: 20px; border-radius: 10px; text-align: center; margin: 20px 0;">
          <h3 style="margin: 0; font-size: 24px;">$${amount}</h3>
          <p style="margin: 5px 0;">Amount Added</p>
        </div>
        
        <p><strong>Previous Balance:</strong> $${(parseFloat(balance) - parseFloat(amount)).toFixed(2)}</p>
        <p><strong>New Balance:</strong> $${balance}</p>
        <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
        
        <p>You can use this balance to post new properties or access premium features.</p>
        
        <div class="language-section">
          <div class="language-title">🌐 English:</div>
          <p>Dear ${userName}, your Real Estate Duhok account has been recharged with $${amount}. Your new balance is $${balance}.</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 العربية:</div>
          <p>عزيزي ${userName}، تم شحن حسابك في تطبيق عقارات دهوك بمبلغ $${amount}. رصيدك الجديد هو $${balance}.</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 کوردی:</div>
          <p>ڕێزدار ${userName}، هەژماری تۆ لە ئەپڵیکەیشنی خانووبەرەی دهوک بە $${amount} زیاد کرا. بالەنسی نوێی تۆ $${balance} یە.</p>
        </div>
      `
    ),
    deletion: baseHTML(
      'Account Deleted - Real Estate Duhok',
      `
        <h2>🗑️ Account Deletion Notice</h2>
        <p>Dear ${userName},</p>
        <p>Your Real Estate Duhok account has been <strong>deleted</strong> by our administration.</p>
        
        <div style="background: #f8d7da; color: #721c24; padding: 15px; border-radius: 8px; border-left: 4px solid #dc3545; margin: 20px 0;">
          <p><strong>Important:</strong> All your data, properties, and files have been permanently removed from our system.</p>
        </div>
        
        <p>If you believe this was done in error or have any questions, please contact our support team immediately.</p>
        
        <div class="language-section">
          <div class="language-title">🌐 English:</div>
          <p>Dear ${userName}, your Real Estate Duhok account has been deleted by admin. If this was a mistake, please contact support.</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 العربية:</div>
          <p>عزيزي ${userName}، تم حذف حسابك في تطبيق عقارات دهوك من قبل المشرف. إذا كان هذا خطأ، يرجى التواصل مع الدعم.</p>
        </div>
        
        <div class="language-section">
          <div class="language-title">🌐 کوردی:</div>
          <p>ڕێزدار ${userName}، هەژماری تۆ لە ئەپڵیکەیشنی خانووبەرەی دهوک لەلایەن بەڕێوەبەرەوە سڕدرایەوە. ئەگەر ئەمە هەڵە بوو، تکایە پەیوەندی بکە بە پشتگیری.</p>
        </div>
      `
    )
  };
}

async function sendEmail(to, messageType, data = {}) {
  if (!EMAIL_ENABLED || !emailTransporter) {
    console.log(`[EMAIL SIMULATION] To: ${to}, Type: ${messageType}`);
    return true;
  }
  
  try {
    const messages = getEmailMessages(
      data.userName || '',
      data.code || '',
      data.amount || '',
      data.balance || ''
    );
    
    const messageTypeObj = messages[messageType];
    if (!messageTypeObj) {
      console.error(`Unknown message type: ${messageType}`);
      return false;
    }
    
    let subject = '';
    switch (messageType) {
      case 'verification':
        subject = 'Email Verification - Real Estate Duhok';
        break;
      case 'approval':
        subject = 'Account Approved - Real Estate Duhok';
        break;
      case 'rejection':
        subject = 'Registration Rejected - Real Estate Duhok';
        break;
      case 'recharge':
        subject = 'Balance Recharged - Real Estate Duhok';
        break;
      case 'deletion':
        subject = 'Account Deleted - Real Estate Duhok';
        break;
      default:
        subject = 'Notification - Real Estate Duhok';
    }
    
    const mailOptions = {
      from: `"Real Estate Duhok" <${EMAIL_USER}>`,
      to: to,
      subject: subject,
      html: messageTypeObj
    };
    
    const info = await emailTransporter.sendMail(mailOptions);
    console.log(`✓ Email sent successfully! Message ID: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error('✗ ERROR SENDING EMAIL:', error.message);
    return false;
  }
}

// In-memory storage
const verificationCodes = new Map();
const pendingUsers = new Map();

// ==================== AUTHENTICATION MIDDLEWARE ====================
const authenticate = (req, res, next) => {
  const token = req.headers['authorization'];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  
  const userId = token.split('-')[0];
  
  // Use pool.query() for database queries
  const sql = 'SELECT * FROM users WHERE id = ?';
  pool.query(sql, [userId], (err, results) => {
    if (err) {
      console.error('Auth error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.length === 0) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    req.user = results[0];
    next();
  });
};

// ==================== REGISTRATION APIs ====================
app.post('/api/register/start', upload.fields([
  { name: 'photo', maxCount: 1 },
  { name: 'id_front', maxCount: 1 },
  { name: 'id_back', maxCount: 1 }
]), async (req, res) => {
  console.log('=== REGISTRATION START ===');
  
  const { fullname, email, password, phone, dob } = req.body;
  const files = req.files;
  
  if (!fullname || !email || !password || !phone) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  
  if (!phone.match(/^\+?[1-9]\d{1,14}$/)) {
    return res.status(400).json({ error: 'Invalid phone number format' });
  }
  
  // Check if email exists using pool
  const checkEmailSql = 'SELECT id FROM users WHERE email = ?';
  pool.query(checkEmailSql, [email], async (err, results) => {
    if (err) {
      console.error('Check email error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length > 0) {
      return res.status(400).json({ error: 'Email already exists' });
    }
    
    const verificationCode = generateVerificationCode();
    
    try {
      const emailSent = await sendEmail(email, 'verification', { code: verificationCode });
      
      if (!emailSent) {
        return res.status(500).json({ error: 'Failed to send verification email.' });
      }
      
      const tempUserId = 'temp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      const expiresAt = Date.now() + 10 * 60 * 1000;
      
      verificationCodes.set(tempUserId, {
        code: verificationCode,
        expiresAt: expiresAt,
        attempts: 0
      });
      
      pendingUsers.set(tempUserId, {
        fullname,
        email,
        password: crypto.createHash('md5').update(password).digest('hex'),
        phone,
        dob: dob || null,
        photo: files.photo ? files.photo[0].filename : null,
        id_front: files.id_front ? files.id_front[0].filename : null,
        id_back: files.id_back ? files.id_back[0].filename : null
      });
      
      res.json({
        success: true,
        message: 'Verification code sent to your email',
        tempUserId: tempUserId
      });
      
    } catch (error) {
      console.error('Email sending error:', error);
      return res.status(500).json({ error: 'Failed to send verification code.' });
    }
  });
});

app.post('/api/register/verify', (req, res) => {
  const { tempUserId, verificationCode } = req.body;
  
  if (!tempUserId || !verificationCode) {
    return res.status(400).json({ error: 'Verification code is required' });
  }
  
  const verificationData = verificationCodes.get(tempUserId);
  const userData = pendingUsers.get(tempUserId);
  
  if (!verificationData || !userData) {
    return res.status(400).json({ error: 'Invalid or expired verification session' });
  }
  
  if (Date.now() > verificationData.expiresAt) {
    verificationCodes.delete(tempUserId);
    pendingUsers.delete(tempUserId);
    return res.status(400).json({ error: 'Verification code has expired' });
  }
  
  if (verificationData.attempts >= 3) {
    verificationCodes.delete(tempUserId);
    pendingUsers.delete(tempUserId);
    return res.status(400).json({ error: 'Too many attempts. Please restart registration.' });
  }
  
  if (verificationData.code !== verificationCode) {
    verificationData.attempts += 1;
    verificationCodes.set(tempUserId, verificationData);
    const attemptsLeft = 3 - verificationData.attempts;
    return res.status(400).json({ 
      error: `Invalid verification code. ${attemptsLeft} attempts remaining.` 
    });
  }
  
  // Create user account using pool
  const sql = `
    INSERT INTO users (fullname, email, password, phone, dob, photo, id_front, id_back, balance, status, role)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0.00, 'pending', 'user')
  `;
  
  const values = [
    userData.fullname,
    userData.email,
    userData.password,
    userData.phone,
    userData.dob,
    userData.photo,
    userData.id_front,
    userData.id_back
  ];
  
  pool.query(sql, values, (err, result) => {
    verificationCodes.delete(tempUserId);
    pendingUsers.delete(tempUserId);
    
    if (err) {
      console.error('Registration error:', err);
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ error: 'Email already exists' });
      }
      return res.status(500).json({ error: 'Registration failed.' });
    }
    
    res.json({ 
      success: true, 
      message: 'Registration successful! Account pending admin approval.',
      userId: result.insertId 
    });
  });
});

app.post('/api/register/resend', async (req, res) => {
  const { tempUserId } = req.body;
  
  if (!tempUserId) {
    return res.status(400).json({ error: 'Session ID is required' });
  }
  
  const userData = pendingUsers.get(tempUserId);
  if (!userData) {
    return res.status(400).json({ error: 'Session expired.' });
  }
  
  const verificationCode = generateVerificationCode();
  
  try {
    const emailSent = await sendEmail(userData.email, 'verification', { code: verificationCode });
    
    if (!emailSent) {
      return res.status(500).json({ error: 'Failed to send verification email.' });
    }
    
    verificationCodes.set(tempUserId, {
      code: verificationCode,
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0
    });
    
    res.json({
      success: true,
      message: 'New verification code sent to your email'
    });
    
  } catch (error) {
    console.error('Resend email error:', error);
    return res.status(500).json({ error: 'Failed to resend verification code' });
  }
});

// ==================== LOGIN API ====================
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  
  const hashedPassword = crypto.createHash('md5').update(password).digest('hex');
  
  const sql = 'SELECT * FROM users WHERE email = ? AND password = ?';
  pool.query(sql, [email, hashedPassword], (err, results) => {
    if (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.length === 0) return res.status(401).json({ error: 'Invalid credentials' });
    
    const user = results[0];
    if (user.status !== 'approved') {
      return res.status(403).json({ error: 'Account pending approval.' });
    }
    
    const token = user.id + '-' + Math.random().toString(36).substr(2);
    res.json({
      success: true,
      token: token,
      user: {
        id: user.id,
        fullname: user.fullname,
        email: user.email,
        role: user.role,
        photo: user.photo,
        balance: user.balance
      }
    });
  });
});

// ==================== PROFILE API ====================
app.get('/api/profile', authenticate, (req, res) => {
  const photoUrl = req.user.photo ? `http://localhost:${PORT}/uploads/${req.user.photo}` : null;
  
  res.json({
    success: true,
    user: {
      id: req.user.id,
      fullname: req.user.fullname,
      email: req.user.email,
      phone: req.user.phone,
      dob: req.user.dob,
      photo: photoUrl,
      balance: req.user.balance,
      status: req.user.status,
      role: req.user.role
    }
  });
});

// ==================== ADMIN APIs ====================
app.get('/api/admin/user-images/:userId', authenticate, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const userId = req.params.userId;
  const sql = 'SELECT fullname, email, phone, photo, id_front, id_back FROM users WHERE id = ?';
  
  pool.query(sql, [userId], (err, results) => {
    if (err) {
      console.error('Error fetching user images:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = results[0];
    const baseUrl = `http://localhost:${PORT}`;
    
    res.json({
      success: true,
      user: {
        fullname: user.fullname,
        email: user.email,
        phone: user.phone
      },
      images: {
        photo: user.photo ? `${baseUrl}/uploads/${user.photo}` : null,
        id_front: user.id_front ? `${baseUrl}/uploads/${user.id_front}` : null,
        id_back: user.id_back ? `${baseUrl}/uploads/${user.id_back}` : null
      }
    });
  });
});

app.get('/api/admin/pending-users', authenticate, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const sql = "SELECT id, fullname, email, phone, dob, photo, id_front, id_back, created_at FROM users WHERE status = 'pending'";
  pool.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching pending users:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    const baseUrl = `http://localhost:${PORT}`;
    const usersWithUrls = results.map(user => ({
      ...user,
      photo_url: user.photo ? `${baseUrl}/uploads/${user.photo}` : null,
      id_front_url: user.id_front ? `${baseUrl}/uploads/${user.id_front}` : null,
      id_back_url: user.id_back ? `${baseUrl}/uploads/${user.id_back}` : null
    }));
    
    res.json({ users: usersWithUrls });
  });
});

app.post('/api/admin/update-status', authenticate, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const { userId, status } = req.body;
  
  if (!userId || !['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid request' });
  }
  
  const getUserSql = 'SELECT fullname, email, phone, photo, id_front, id_back FROM users WHERE id = ?';
  pool.query(getUserSql, [userId], async (err, results) => {
    if (err) {
      console.error('Error getting user info:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = results[0];
    
    if (status === 'rejected') {
      const deleteFile = (filename) => {
        if (filename) {
          const filePath = path.join(__dirname, 'uploads', filename);
          fs.unlink(filePath, (err) => {
            if (err && err.code !== 'ENOENT') console.error('Error deleting file:', err);
          });
        }
      };
      
      deleteFile(user.photo);
      deleteFile(user.id_front);
      deleteFile(user.id_back);
      
      try {
        await sendEmail(user.email, 'rejection', { userName: user.fullname });
      } catch (emailError) {
        console.error('Exception sending rejection email:', emailError.message);
      }
      
      const deleteSql = 'DELETE FROM users WHERE id = ?';
      pool.query(deleteSql, [userId], (err) => {
        if (err) {
          console.error('Error deleting user:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        res.json({ success: true, message: 'User rejected and deleted.' });
      });
    } else {
      const sql = 'UPDATE users SET status = ? WHERE id = ?';
      pool.query(sql, [status, userId], async (err) => {
        if (err) {
          console.error('Error updating status:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        
        try {
          await sendEmail(user.email, 'approval', { userName: user.fullname });
        } catch (emailError) {
          console.error('Exception sending approval email:', emailError.message);
        }
        
        res.json({ success: true, message: 'User approved.' });
      });
    }
  });
});

app.post('/api/admin/recharge', authenticate, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const { userId, amount } = req.body;
  
  if (!userId || !amount || isNaN(amount) || parseFloat(amount) <= 0) {
    return res.status(400).json({ error: 'Invalid amount' });
  }
  
  const amountFloat = parseFloat(amount).toFixed(2);
  
  const getUserSql = 'SELECT fullname, email, phone, balance FROM users WHERE id = ?';
  pool.query(getUserSql, [userId], async (err, results) => {
    if (err) {
      console.error('Error getting user info:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = results[0];
    const currentBalance = parseFloat(user.balance);
    const newBalance = currentBalance + parseFloat(amountFloat);
    
    const updateSql = 'UPDATE users SET balance = balance + ? WHERE id = ?';
    pool.query(updateSql, [amountFloat, userId], async (err) => {
      if (err) {
        console.error('Error recharging balance:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      try {
        await sendEmail(user.email, 'recharge', { 
          userName: user.fullname, 
          amount: amountFloat, 
          balance: newBalance.toFixed(2) 
        });
      } catch (emailError) {
        console.error('Exception sending recharge email:', emailError.message);
      }
      
      res.json({ 
        success: true, 
        message: `Balance recharged by $${amountFloat}.`,
        newBalance: newBalance.toFixed(2)
      });
    });
  });
});

app.get('/api/admin/all-users', authenticate, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const sql = "SELECT id, fullname, email, phone, balance, status, created_at FROM users WHERE role = 'user' AND status != 'rejected' ORDER BY created_at DESC";
  pool.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching all users:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ users: results });
  });
});

app.delete('/api/admin/users/:userId', authenticate, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const userId = req.params.userId;
  
  if (userId == req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own account' });
  }
  
  const getUserSql = 'SELECT fullname, email FROM users WHERE id = ?';
  pool.query(getUserSql, [userId], async (err, results) => {
    if (err) {
      console.error('Error getting user info:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const user = results[0];
    
    try {
      await sendEmail(user.email, 'deletion', { userName: user.fullname });
    } catch (emailError) {
      console.error('Exception sending deletion email:', emailError.message);
    }
    
    const getFilesSql = 'SELECT photo, id_front, id_back FROM users WHERE id = ?';
    pool.query(getFilesSql, [userId], (err, fileResults) => {
      if (err) {
        console.error('Error getting user files:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (fileResults.length > 0) {
        const userFiles = fileResults[0];
        const deleteFile = (filename) => {
          if (filename) {
            const filePath = path.join(__dirname, 'uploads', filename);
            fs.unlink(filePath, (err) => {
              if (err && err.code !== 'ENOENT') console.error('Error deleting file:', err);
            });
          }
        };
        
        deleteFile(userFiles.photo);
        deleteFile(userFiles.id_front);
        deleteFile(userFiles.id_back);
      }
      
      const getPropertiesSql = 'SELECT video_path FROM properties WHERE user_id = ?';
      pool.query(getPropertiesSql, [userId], (err, propertyResults) => {
        if (propertyResults && propertyResults.length > 0) {
          propertyResults.forEach(property => {
            if (property.video_path) {
              const videoPath = path.join(__dirname, 'uploads', property.video_path);
              fs.unlink(videoPath, (err) => {
                if (err && err.code !== 'ENOENT') console.error('Error deleting property video:', err);
              });
            }
          });
        }
        
        const deletePropertiesSql = 'DELETE FROM properties WHERE user_id = ?';
        pool.query(deletePropertiesSql, [userId], (err) => {
          if (err) console.error('Error deleting user properties:', err);
          
          const deleteRequestsSql = 'DELETE FROM purchase_requests WHERE user_id = ?';
          pool.query(deleteRequestsSql, [userId], (err) => {
            if (err) console.error('Error deleting purchase requests:', err);
            
            const deleteUserSql = 'DELETE FROM users WHERE id = ?';
            pool.query(deleteUserSql, [userId], (err) => {
              if (err) {
                console.error('Error deleting user:', err);
                return res.status(500).json({ error: 'Database error' });
              }
              
              res.json({ success: true, message: 'User deleted successfully.' });
            });
          });
        });
      });
    });
  });
});

// ==================== PROPERTY APIs ====================
const propertyUpload = multer({ 
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB for videos
});

// GET ALL PROPERTIES
app.get('/api/all-properties', authenticate, (req, res) => {
  const { block, type, limit } = req.query;
  let sql = `
    SELECT p.*, u.fullname as user_name, u.photo as user_photo, u.email as user_email
    FROM properties p
    LEFT JOIN users u ON p.user_id = u.id
    WHERE p.status = 'active'
  `;
  const params = [];
  
  if (block) {
    sql += ' AND p.block = ?';
    params.push(block);
  }
  
  if (type) {
    sql += ' AND p.type = ?';
    params.push(type);
  }
  
  sql += ' ORDER BY p.created_at DESC';
  
  if (limit) {
    sql += ' LIMIT ?';
    params.push(parseInt(limit));
  }
  
  pool.query(sql, params, (err, results) => {
    if (err) {
      console.error('Error fetching all properties:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ properties: results });
  });
});

// GET USER PROPERTIES
app.get('/api/my-properties', authenticate, (req, res) => {
  const { block, type } = req.query;
  let sql = 'SELECT * FROM properties WHERE user_id = ?';
  const params = [req.user.id];
  
  if (block) {
    sql += ' AND block = ?';
    params.push(block);
  }
  
  if (type) {
    sql += ' AND type = ?';
    params.push(type);
  }
  
  sql += ' ORDER BY created_at DESC';
  
  pool.query(sql, params, (err, results) => {
    if (err) {
      console.error('Error fetching user properties:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ properties: results });
  });
});

// GET PROPERTY BY ID
app.get('/api/properties/:id', authenticate, (req, res) => {
  const sql = `
    SELECT p.*, u.fullname as user_name, u.photo as user_photo, u.email as user_email
    FROM properties p
    LEFT JOIN users u ON p.user_id = u.id
    WHERE p.id = ?
  `;
  
  pool.query(sql, [req.params.id], (err, results) => {
    if (err) {
      console.error('Error fetching property:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    if (results.length === 0) {
      return res.status(404).json({ error: 'Property not found' });
    }
    res.json({ success: true, property: results[0] });
  });
});

// ADD PROPERTY (with $5 fee) - FIXED VERSION
app.post('/api/properties', authenticate, propertyUpload.single('video'), (req, res) => {
  // Check user balance
  const checkBalanceSql = 'SELECT balance FROM users WHERE id = ?';
  pool.query(checkBalanceSql, [req.user.id], (err, results) => {
    if (err) {
      console.error('Error checking balance:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const userBalance = parseFloat(results[0].balance);
    const postFee = 5.00;
    
    if (userBalance < postFee) {
      return res.status(400).json({ 
        error: `Insufficient balance. Need $${postFee}, Your balance: $${userBalance.toFixed(2)}` 
      });
    }
    
    // Get user info for property
    const getUserSql = 'SELECT fullname, photo FROM users WHERE id = ?';
    pool.query(getUserSql, [req.user.id], (err, userResults) => {
      if (err) {
        console.error('Error getting user info:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      const user = userResults[0];
      const {
        block,
        type,
        x,
        y,
        measures,
        price,
        bedrooms,
        bathrooms,
        kitchens,
        description,
        status
      } = req.body;
      
      if (!block || !type || !x || !y || !price) {
        return res.status(400).json({ error: 'Required fields missing' });
      }
      
      // Insert property directly using pool.query (no transaction needed)
      const insertPropertySql = `
        INSERT INTO properties 
        (user_id, user_name, user_photo, block, type, x_coordinate, y_coordinate, 
         measures, price, bedrooms, bathrooms, kitchens, description, video_path, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      
      const values = [
        req.user.id,
        user.fullname,
        user.photo,
        block,
        type,
        parseFloat(x),
        parseFloat(y),
        measures || '',
        parseFloat(price),
        parseInt(bedrooms) || 0,
        parseInt(bathrooms) || 0,
        parseInt(kitchens) || 0,
        description || '',
        req.file ? req.file.filename : null,
        status || 'active'
      ];
      
      pool.query(insertPropertySql, values, (err, result) => {
        if (err) {
          console.error('Error adding property:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        
        // Deduct fee from balance after successful insertion
        const updateBalanceSql = 'UPDATE users SET balance = balance - ? WHERE id = ?';
        pool.query(updateBalanceSql, [postFee, req.user.id], (err) => {
          if (err) {
            console.error('Error updating balance:', err);
            // Property was added but balance update failed
            return res.status(500).json({ 
              error: 'Property added but balance update failed. Please contact admin.' 
            });
          }
          
          res.json({ 
            success: true, 
            message: `Property posted successfully! $${postFee} deducted from your balance`,
            propertyId: result.insertId,
            newBalance: userBalance - postFee
          });
        });
      });
    });
  });
});

// DELETE PROPERTY
// DELETE PROPERTY - FIXED VERSION
app.delete('/api/properties/:id', authenticate, (req, res) => {
    const propertyId = req.params.id;
    
    const checkSql = 'SELECT user_id, video_path FROM properties WHERE id = ?';
    pool.query(checkSql, [propertyId], (err, results) => {
        if (err) {
            console.error('Error checking property:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (results.length === 0) {
            return res.status(404).json({ error: 'Property not found' });
        }
        
        if (results[0].user_id !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ error: 'You can only delete your own properties' });
        }
        
        const videoPath = results[0].video_path;
        const deleteVideo = req.query.deleteVideo === 'true'; // Changed from req.body to req.query
        
        if (deleteVideo && videoPath) {
            const filePath = path.join(__dirname, 'uploads', videoPath);
            fs.unlink(filePath, (err) => {
                if (err && err.code !== 'ENOENT') console.error('Error deleting video file:', err);
            });
        }
        
        const deleteSql = 'DELETE FROM properties WHERE id = ?';
        pool.query(deleteSql, [propertyId], (err) => {
            if (err) {
                console.error('Error deleting property:', err);
                return res.status(500).json({ error: 'Database error' });
            }
            
            // Also delete purchase requests for this property
            const deleteRequestsSql = 'DELETE FROM purchase_requests WHERE property_id = ?';
            pool.query(deleteRequestsSql, [propertyId], (err) => {
                if (err) console.error('Error deleting purchase requests:', err);
                
                res.json({ 
                    success: true, 
                    message: 'Property deleted successfully',
                    videoDeleted: deleteVideo && videoPath ? true : false
                });
            });
        });
    });
});

// GET RECENT PROPERTIES
app.get('/api/recent-properties', authenticate, (req, res) => {
  const sql = `
    SELECT p.*, u.fullname as user_name, u.photo as user_photo, 
           TIMESTAMPDIFF(MINUTE, p.created_at, NOW()) as minutes_ago
    FROM properties p
    LEFT JOIN users u ON p.user_id = u.id
    WHERE p.status = 'active' 
    AND p.created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
    ORDER BY p.created_at DESC
    LIMIT 20
  `;
  
  pool.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching recent properties:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    const properties = results.map(prop => ({
      ...prop,
      time_ago: formatTimeAgo(prop.minutes_ago)
    }));
    
    res.json({ properties });
  });
});

// ==================== PURCHASE REQUEST APIs ====================
app.post('/api/purchase-requests', authenticate, (req, res) => {
  const { property_id, action, message } = req.body;
  
  if (!property_id || !action || !['buy', 'rent'].includes(action)) {
    return res.status(400).json({ error: 'property_id and action (buy/rent) are required.' });
  }
  
  const checkPropertySql = 'SELECT * FROM properties WHERE id = ? AND status = "active"';
  pool.query(checkPropertySql, [property_id], (err, results) => {
    if (err) {
      console.error('Error checking property:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'Property not found or not available' });
    }
    
    const property = results[0];
    
    if (property.user_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot request your own property' });
    }
    
    const checkExistingSql = `
      SELECT * FROM purchase_requests 
      WHERE property_id = ? AND user_id = ? AND status = 'pending'
    `;
    pool.query(checkExistingSql, [property_id, req.user.id], (err, existingResults) => {
      if (err) {
        console.error('Error checking existing requests:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (existingResults.length > 0) {
        return res.status(400).json({ error: 'You already have a pending request for this property' });
      }
      
      const getBuyerSql = 'SELECT fullname, email, phone FROM users WHERE id = ?';
      pool.query(getBuyerSql, [req.user.id], (err, buyerResults) => {
        if (err) {
          console.error('Error getting buyer info:', err);
          return res.status(500).json({ error: 'Database error' });
        }
        
        const buyer = buyerResults[0];
        
        const insertRequestSql = `
          INSERT INTO purchase_requests 
          (property_id, user_id, buyer_name, buyer_email, buyer_phone, action, message, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        `;
        
        const values = [
          property_id,
          req.user.id,
          buyer.fullname,
          buyer.email,
          buyer.phone || '',
          action,
          message || ''
        ];
        
        pool.query(insertRequestSql, values, (err, result) => {
          if (err) {
            console.error('Error creating purchase request:', err);
            return res.status(500).json({ error: 'Database error' });
          }
          
          res.json({ 
            success: true, 
            message: 'Purchase request submitted! Admin will review.',
            requestId: result.insertId
          });
        });
      });
    });
  });
});

app.get('/api/admin/purchase-requests', authenticate, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const sql = `
    SELECT pr.*, 
           p.block, p.type, p.measures, p.price, p.status as property_status,
           p.user_id as seller_id,
           u.fullname as seller_name,
           u.email as seller_email
    FROM purchase_requests pr
    LEFT JOIN properties p ON pr.property_id = p.id
    LEFT JOIN users u ON p.user_id = u.id
    ORDER BY pr.created_at DESC
  `;
  
  pool.query(sql, (err, results) => {
    if (err) {
      console.error('Error fetching purchase requests:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ requests: results });
  });
});

app.post('/api/admin/purchase-requests/:id/update', authenticate, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const { status } = req.body;
  const requestId = req.params.id;
  
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  
  const getRequestSql = 'SELECT * FROM purchase_requests WHERE id = ?';
  pool.query(getRequestSql, [requestId], (err, results) => {
    if (err) {
      console.error('Error getting request:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    const request = results[0];
    
    const updateRequestSql = 'UPDATE purchase_requests SET status = ? WHERE id = ?';
    pool.query(updateRequestSql, [status, requestId], (err) => {
      if (err) {
        console.error('Error updating request:', err);
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (status === 'approved') {
        const updatePropertySql = 'UPDATE properties SET status = ? WHERE id = ?';
        const propertyStatus = request.action === 'buy' ? 'sold' : 'rented';
        
        pool.query(updatePropertySql, [propertyStatus, request.property_id], (err) => {
          if (err) {
            console.error('Error updating property:', err);
            return res.status(500).json({ error: 'Database error' });
          }
          
          res.json({ 
            success: true, 
            message: `Request approved. Property marked as ${propertyStatus}.` 
          });
        });
      } else {
        res.json({ success: true, message: 'Request rejected.' });
      }
    });
  });
});

app.get('/api/my-purchase-requests', authenticate, (req, res) => {
  const sql = `
    SELECT pr.*, 
           p.block, p.type, p.measures, p.price, p.status as property_status
    FROM purchase_requests pr
    LEFT JOIN properties p ON pr.property_id = p.id
    WHERE pr.user_id = ?
    ORDER BY pr.created_at DESC
  `;
  
  pool.query(sql, [req.user.id], (err, results) => {
    if (err) {
      console.error('Error fetching user purchase requests:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ requests: results });
  });
});

// ==================== UTILITY APIs ====================
app.post('/api/test-email', authenticate, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  const { email, messageType } = req.body;
  
  if (!email || !messageType) {
    return res.status(400).json({ error: 'Email and message type are required' });
  }
  
  const testData = {
    userName: 'Test User',
    code: '123456',
    amount: '100.00',
    balance: '150.00'
  };
  
  try {
    const emailSent = await sendEmail(email, messageType, testData);
    
    if (emailSent) {
      res.json({ success: true, message: 'Test email sent successfully!' });
    } else {
      res.json({ success: false, message: 'Failed to send test email.' });
    }
  } catch (error) {
    console.error('Test email error:', error);
    res.status(500).json({ error: 'Test email failed', details: error.message });
  }
});

app.get('/api/status', (req, res) => {
  res.json({ 
    status: 'running', 
    message: 'Real Estate API is running',
    time: new Date().toISOString(),
    emailEnabled: EMAIL_ENABLED,
    emailUser: EMAIL_USER || 'Not configured',
    multilingualEmails: true
  });
});

// ==================== HELPER FUNCTIONS ====================
function formatTimeAgo(minutes) {
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

// ==================== CLEANUP ====================
setInterval(() => {
  const now = Date.now();
  let cleaned = 0;
  for (const [tempUserId, data] of verificationCodes.entries()) {
    if (now > data.expiresAt) {
      verificationCodes.delete(tempUserId);
      pendingUsers.delete(tempUserId);
      cleaned++;
    }
  }
  if (cleaned > 0) {
    console.log(`Cleaned up ${cleaned} expired verification sessions`);
  }
}, 5 * 60 * 1000);

// ==================== ERROR HANDLING ====================
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ==================== START SERVER ====================
app.listen(PORT, () => {
  console.log(`=========================================`);
  console.log(`Real Estate Duhok Application`);
  console.log(`=========================================`);
  console.log(`Server running on: http://localhost:${PORT}`);
  console.log(`Database: Using connection pool`);
  console.log(`Email Status: ${EMAIL_ENABLED ? 'ENABLED ✓' : 'DISABLED ✗'}`);
  console.log(`Multilingual Emails: ENABLED ✓`);
  if (EMAIL_ENABLED) {
    console.log(`Email User: ${EMAIL_USER}`);
  }
  console.log(`=========================================`);
  console.log(`Available URLs:`);
  console.log(`- Home: http://localhost:${PORT}/`);
  console.log(`- Dashboard: http://localhost:${PORT}/dashboard.html`);
  console.log(`- Admin: http://localhost:${PORT}/admin.html`);
  console.log(`- API Status: http://localhost:${PORT}/api/status`);
  console.log(`=========================================`);
});