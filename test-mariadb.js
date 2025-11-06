#!/usr/bin/env node

/**
 * MariaDB-specific test script
 * 
 * This script tests MariaDB-specific features and compatibility
 */

require('dotenv').config();
const DatabaseConnection = require('./lib/database');
const SchemaExtractor = require('./lib/schemaExtractor');

async function testMariaDB() {
  console.log('🧪 Testing MariaDB compatibility...');

  // Test configuration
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
    // Test connection
    console.log('📡 Testing MariaDB connection...');
    await db.connect();
    
    // Test engine detection
    console.log(`✅ Engine detection: ${db.actualEngine || 'Unknown'}`);
    console.log(`📋 Version: ${db.engineVersion || 'Unknown'}`);
    console.log(`🔍 Is MariaDB: ${db.isMariaDB()}`);
    console.log(`🔍 Is MySQL Compatible: ${db.isMySQLCompatible()}`);

    // Test basic query
    console.log('📊 Testing basic query...');
    const result = await db.query('SELECT 1 as test');
    console.log(`✅ Query result: ${JSON.stringify(result)}`);

    // Test schema extraction
    console.log('📊 Testing schema extraction...');
    const extractor = new SchemaExtractor(db);
    
    // Test tables extraction
    const tables = await extractor.extractTables();
    console.log(`✅ Found ${tables.length} tables`);
    
    // Show sample table if any exists
    if (tables.length > 0) {
      const sampleTable = tables[0];
      console.log(`📋 Sample table: ${sampleTable.name}`);
      console.log(`   Columns: ${sampleTable.columns.length}`);
      
      if (sampleTable.columns.length > 0) {
        const sampleColumn = sampleTable.columns[0];
        console.log(`   Sample column: ${sampleColumn.name} (${sampleColumn.type})`);
        if (sampleColumn.columnType) {
          console.log(`   Full column type: ${sampleColumn.columnType}`);
        }
        if (sampleColumn.collation) {
          console.log(`   Collation: ${sampleColumn.collation}`);
        }
      }
    }

    // Test views extraction
    const views = await extractor.extractViews();
    console.log(`✅ Found ${views.length} views`);

    // Test indexes extraction
    const indexes = await extractor.extractIndexes();
    console.log(`✅ Found ${indexes.length} indexes`);

    // Test constraints extraction
    const constraints = await extractor.extractConstraints();
    console.log(`✅ Found ${constraints.length} constraints`);

    console.log('🎉 MariaDB compatibility test completed successfully!');

  } catch (error) {
    console.error('❌ MariaDB test failed:', error.message);
    
    // Provide helpful error messages for common issues
    if (error.message.includes('ECONNREFUSED')) {
      console.error('💡 Tip: Make sure MariaDB is running and accessible');
    } else if (error.message.includes('Access denied')) {
      console.error('💡 Tip: Check your username, password, and database permissions');
    } else if (error.message.includes('Unknown database')) {
      console.error('💡 Tip: Make sure the database exists');
    } else if (error.message.includes('Unknown column')) {
      console.error('💡 Tip: This might be a MariaDB version compatibility issue');
    }
    
    console.error('Stack trace:', error.stack);
    process.exit(1);
  } finally {
    await db.close();
  }
}

// Test MariaDB-specific SQL generation
function testMariaDBSQLGeneration() {
  console.log('\n🧪 Testing MariaDB SQL generation...');
  
  const SqlGenerator = require('./lib/sqlGenerator');
  
  // Mock differences for testing
  const mockDifferences = {
    tables: {
      added: [{
        name: 'test_table',
        columns: [{
          name: 'id',
          type: 'int',
          columnType: 'int(11)',
          nullable: false,
          default: null,
          extra: 'auto_increment',
          key: 'PRI',
          collation: null
        }, {
          name: 'name',
          type: 'varchar',
          columnType: 'varchar(255)',
          nullable: false,
          default: null,
          extra: '',
          key: '',
          collation: 'utf8mb4_unicode_ci'
        }]
      }],
      removed: [],
      modified: []
    },
    views: { added: [], removed: [], modified: [] },
    indexes: { added: [], removed: [] },
    constraints: { added: [], removed: [] }
  };

  const generator = new SqlGenerator(mockDifferences, 'mariadb');
  const sql = generator.generatePatchScript();
  
  console.log('📄 Generated MariaDB SQL:');
  console.log('='.repeat(50));
  console.log(sql);
  console.log('='.repeat(50));
  
  // Verify MariaDB-specific features
  if (sql.includes('int(11)')) {
    console.log('✅ Full column types preserved');
  }
  if (sql.includes('`')) {
    console.log('✅ MariaDB identifier escaping used');
  }
  if (sql.includes('AUTO_INCREMENT')) {
    console.log('✅ AUTO_INCREMENT syntax detected');
  }
  
  console.log('🎉 MariaDB SQL generation test completed!');
}

// Run tests if this file is executed directly
if (require.main === module) {
  testMariaDB()
    .then(() => testMariaDBSQLGeneration())
    .catch(error => {
      console.error('❌ Test suite failed:', error.message);
      process.exit(1);
    });
}

module.exports = { testMariaDB, testMariaDBSQLGeneration };
