// config/database.js
const mysql = require('mysql2');
const crypto = require('crypto');

// Create connection POOL instead of single connection
const pool = mysql.createPool({
  host: 'bu4hcquinq4ilcfrlobm-mysql.services.clever-cloud.com',
  user: 'uiwoslkshinbmtws',
  password: 'OFG7mDZL9scMQE4xBHfP',
  database: 'bu4hcquinq4ilcfrlobm',

  //  host: 'localhost',
  // user: 'root',
  // password: '',
  // database: 'real_estate_db12',
  
  // Pool configuration
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  maxIdle: 10,
  idleTimeout: 60000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

// Test the pool connection
pool.getConnection((err, connection) => {
  if (err) {
    console.error('Error getting connection from pool:', err);
    return;
  }
  
  console.log('Connected to MySQL database via pool');
  
  // Initialize database tables
  createTables(connection);
  
  // Release connection back to pool
  connection.release();
});

// Function to create tables
function createTables(connection) {
  const usersTable = `
    CREATE TABLE IF NOT EXISTS users (
      id INT PRIMARY KEY AUTO_INCREMENT,
      fullname VARCHAR(100) NOT NULL,
      email VARCHAR(100) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      phone VARCHAR(20),
      dob DATE,
      photo VARCHAR(255),
      id_front VARCHAR(255),
      id_back VARCHAR(255),
      balance DECIMAL(10,2) DEFAULT 0.00,
      status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
      role ENUM('user', 'admin') DEFAULT 'user',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  const propertiesTable = `
    CREATE TABLE IF NOT EXISTS properties (
      id INT PRIMARY KEY AUTO_INCREMENT,
      user_id INT NOT NULL,
      user_name VARCHAR(100),
      user_photo VARCHAR(255),
      block VARCHAR(50) NOT NULL,
      type ENUM('rent', 'sell', 'farm') NOT NULL,
      x_coordinate DECIMAL(10, 6) NOT NULL,
      y_coordinate DECIMAL(10, 6) NOT NULL,
      measures VARCHAR(100),
      price DECIMAL(12, 2) NOT NULL,
      bedrooms INT DEFAULT 0,
      bathrooms INT DEFAULT 0,
      kitchens INT DEFAULT 0,
      description TEXT,
      video_path VARCHAR(255),
      status ENUM('active', 'sold', 'rented') DEFAULT 'active',
      view_count INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `;

  const purchaseRequestsTable = `
    CREATE TABLE IF NOT EXISTS purchase_requests (
      id INT PRIMARY KEY AUTO_INCREMENT,
      property_id INT NOT NULL,
      user_id INT NOT NULL,
      buyer_name VARCHAR(100),
      buyer_email VARCHAR(100),
      buyer_phone VARCHAR(20),
      action ENUM('buy', 'rent') NOT NULL,
      status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
      message TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `;

  // Execute table creation
  connection.query(usersTable, (err) => {
    if (err) {
      console.error('Error creating users table:', err);
      return;
    }
    console.log('Users table checked/created');
    
    // Insert admin user if not exists
    const checkAdmin = `SELECT * FROM users WHERE email = 'admin@admin.com'`;
    connection.query(checkAdmin, (err, results) => {
      if (err) {
        console.error('Error checking admin:', err);
        return;
      }
      
      if (results.length === 0) {
        const adminPassword = crypto.createHash('md5').update('admin123').digest('hex');
        const insertAdmin = `
          INSERT INTO users (fullname, email, password, phone, role, status, balance) 
          VALUES ('Administrator', 'admin@admin.com', ?, '0000000000', 'admin', 'approved', 10000.00)
        `;
        connection.query(insertAdmin, [adminPassword], (err) => {
          if (err) {
            console.error('Error creating admin user:', err);
            return;
          }
          console.log('Admin user created with $10,000 balance');
        });
      } else {
        console.log('Admin user already exists');
      }
    });
    
    // Create properties table
    connection.query(propertiesTable, (err) => {
      if (err) {
        console.error('Error creating properties table:', err);
        return;
      }
      console.log('Properties table checked/created');
      
      // Create purchase requests table
      connection.query(purchaseRequestsTable, (err) => {
        if (err) {
          console.error('Error creating purchase_requests table:', err);
          return;
        }
        console.log('Purchase requests table checked/created');
      });
    });
  });
}

// Export the pool
module.exports = pool;