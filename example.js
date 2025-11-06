#!/usr/bin/env node

/**
 * Example usage of SQL Schema Comparator
 * 
 * This file demonstrates how to use the schema comparison tool programmatically
 * instead of using the CLI interface.
 */

require('dotenv').config();
const DatabaseConnection = require('./lib/database');
const SchemaExtractor = require('./lib/schemaExtractor');
const SchemaComparator = require('./lib/schemaComparator');
const SqlGenerator = require('./lib/sqlGenerator');

async function compareSchemas() {
  try {
    console.log('🔍 Starting programmatic schema comparison...');

    // Configure database connections
    const sourceConfig = {
      type: 'mysql', // or 'postgres'
      host: 'localhost',
      port: 3306,
      user: 'root',
      password: 'password',
      database: 'source_db'
    };

    const targetConfig = {
      type: 'mysql', // or 'postgres'
      host: 'localhost',
      port: 3306,
      user: 'root',
      password: 'password',
      database: 'target_db'
    };

    // Create connections
    const sourceDb = new DatabaseConnection(sourceConfig);
    const targetDb = new DatabaseConnection(targetConfig);

    try {
      // Connect to databases
      await sourceDb.connect();
      await targetDb.connect();

      // Extract schemas
      const sourceExtractor = new SchemaExtractor(sourceDb);
      const targetExtractor = new SchemaExtractor(targetDb);

      const sourceSchema = await sourceExtractor.extractSchema();
      const targetSchema = await targetExtractor.extractSchema();

      // Compare schemas
      const comparator = new SchemaComparator(sourceSchema, targetSchema, sourceConfig.type);
      const differences = comparator.compare();

      // Check if there are differences
      if (comparator.hasDifferences()) {
        console.log('✅ Found schema differences!');
        
        // Generate SQL patch script
        const sqlGenerator = new SqlGenerator(differences, sourceConfig.type);
        const patchScript = sqlGenerator.generatePatchScript();
        
        console.log('Generated SQL Patch Script:');
        console.log('='.repeat(50));
        console.log(patchScript);
        console.log('='.repeat(50));

        // You can also access the raw differences object
        console.log('\nRaw differences object:');
        console.log(JSON.stringify(differences, null, 2));

      } else {
        console.log('✅ No differences found. Schemas are in sync!');
      }

    } finally {
      // Clean up connections
      await sourceDb.close();
      await targetDb.close();
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

// Run the comparison if this file is executed directly
if (require.main === module) {
  compareSchemas();
}

// Export for use in other modules
module.exports = { compareSchemas };
