#!/usr/bin/env node

/**
 * Test script specifically for constraints extraction
 * This helps debug the constraint query issues
 */

require('dotenv').config();
const DatabaseConnection = require('./lib/database');

async function testConstraintsQuery() {
  console.log('🧪 Testing MariaDB constraints extraction...');

  const config = {
    type: 'mariadb',
    host: process.env.SOURCE_DB_HOST || 'localhost',
    port: parseInt(process.env.SOURCE_DB_PORT) || 3306,
    user: process.env.SOURCE_DB_USER || 'root',
    password: process.env.SOURCE_DB_PASSWORD || '',
    database: process.env.SOURCE_DB_NAME || 'test'
  };

  const db = new DatabaseConnection(config);

  try {
    await db.connect();
    console.log('✅ Connected to MariaDB');

    // Test the specific constraints query
    const constraintsSql = `
      SELECT 
        tc.TABLE_NAME as table_name,
        tc.CONSTRAINT_NAME as constraint_name,
        tc.CONSTRAINT_TYPE as constraint_type,
        kcu.COLUMN_NAME as column_name,
        kcu.REFERENCED_TABLE_NAME as referenced_table_name,
        kcu.REFERENCED_COLUMN_NAME as referenced_column_name
      FROM information_schema.TABLE_CONSTRAINTS tc
      JOIN information_schema.KEY_COLUMN_USAGE kcu 
        ON tc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME 
        AND tc.TABLE_SCHEMA = kcu.TABLE_SCHEMA
      WHERE tc.TABLE_SCHEMA = ?
      AND tc.CONSTRAINT_TYPE IN ('PRIMARY KEY', 'UNIQUE', 'FOREIGN KEY', 'CHECK')
      ORDER BY tc.TABLE_NAME, tc.CONSTRAINT_NAME
      LIMIT 10
    `;

    console.log('📊 Testing constraints query...');
    const results = await db.query(constraintsSql, [db.config.database]);
    console.log(`✅ Constraints query successful! Found ${results.length} constraints`);
    
    if (results.length > 0) {
      console.log('📋 Sample constraints:');
      results.slice(0, 3).forEach(constraint => {
        console.log(`  - ${constraint.table_name}.${constraint.constraint_name} (${constraint.constraint_type})`);
      });
    }

    // Test MariaDB version
    const versionResult = await db.query('SELECT VERSION() as version');
    console.log(`📋 MariaDB Version: ${versionResult[0].version}`);

    // Test database schema
    const schemaResult = await db.query('SELECT DATABASE() as current_database');
    console.log(`📋 Current Database: ${schemaResult[0].current_database}`);

    // Test information_schema access
    const tablesResult = await db.query(
      'SELECT COUNT(*) as table_count FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', 
      [db.config.database]
    );
    console.log(`📋 Tables in database: ${tablesResult[0].table_count}`);

    console.log('🎉 All constraint tests passed!');

  } catch (error) {
    console.error('❌ Constraint test failed:', error.message);
    
    if (error.message.includes('Unknown column')) {
      console.error('💡 The column referenced in the query doesn\'t exist');
      console.error('💡 This might be a MariaDB version compatibility issue');
      
      // Try to get the actual schema of the tables
      try {
        console.log('\n🔍 Debugging information_schema structure...');
        
        const tcColumns = await db.query(`
          SELECT COLUMN_NAME 
          FROM information_schema.COLUMNS 
          WHERE TABLE_SCHEMA = 'information_schema' 
          AND TABLE_NAME = 'TABLE_CONSTRAINTS'
          ORDER BY ORDINAL_POSITION
        `);
        console.log('📋 TABLE_CONSTRAINTS columns:', tcColumns.map(c => c.COLUMN_NAME).join(', '));
        
        const kcuColumns = await db.query(`
          SELECT COLUMN_NAME 
          FROM information_schema.COLUMNS 
          WHERE TABLE_SCHEMA = 'information_schema' 
          AND TABLE_NAME = 'KEY_COLUMN_USAGE'
          ORDER BY ORDINAL_POSITION
        `);
        console.log('📋 KEY_COLUMN_USAGE columns:', kcuColumns.map(c => c.COLUMN_NAME).join(', '));
        
      } catch (debugError) {
        console.error('❌ Could not get debug information:', debugError.message);
      }
    }
    
    process.exit(1);
  } finally {
    await db.close();
  }
}

if (require.main === module) {
  testConstraintsQuery();
}

