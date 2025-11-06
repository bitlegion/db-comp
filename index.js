#!/usr/bin/env node

require('dotenv').config();
const { program } = require('commander');
const chalk = require('chalk');
const fs = require('fs').promises;
const path = require('path');

const DatabaseConnection = require('./lib/database');
const SchemaExtractor = require('./lib/schemaExtractor');
const SchemaComparator = require('./lib/schemaComparator');
const SqlGenerator = require('./lib/sqlGenerator');

program
  .name('sqlcompare')
  .description('Compare database schemas and generate SQL patch scripts')
  .version('1.0.0');

program
  .command('compare')
  .description('Compare source and target database schemas')
  .option('-o, --output <file>', 'Output file for patch script', 'patch.sql')
  .option('-f, --format <format>', 'Output format (sql|json)', 'sql')
  .action(async (options) => {
    try {
      console.log(chalk.blue('🔍 Starting database schema comparison...'));
      
      // Validate environment variables
      validateEnvironment();
      
      // Create database connections
      const sourceConfig = {
        type: process.env.SOURCE_DB_TYPE,
        host: process.env.SOURCE_DB_HOST,
        port: parseInt(process.env.SOURCE_DB_PORT),
        user: process.env.SOURCE_DB_USER,
        password: process.env.SOURCE_DB_PASSWORD,
        database: process.env.SOURCE_DB_NAME
      };

      const targetConfig = {
        type: process.env.TARGET_DB_TYPE,
        host: process.env.TARGET_DB_HOST,
        port: parseInt(process.env.TARGET_DB_PORT),
        user: process.env.TARGET_DB_USER,
        password: process.env.TARGET_DB_PASSWORD,
        database: process.env.TARGET_DB_NAME
      };

      const sourceDb = new DatabaseConnection(sourceConfig);
      const targetDb = new DatabaseConnection(targetConfig);

      try {
        // Connect to databases
        console.log(chalk.yellow('📡 Connecting to source database...'));
        await sourceDb.connect();
        
        console.log(chalk.yellow('📡 Connecting to target database...'));
        await targetDb.connect();

        // Extract schemas
        console.log(chalk.yellow('📊 Extracting source schema...'));
        const sourceExtractor = new SchemaExtractor(sourceDb);
        const sourceSchema = await sourceExtractor.extractSchema();
        
        console.log(chalk.yellow('📊 Extracting target schema...'));
        const targetExtractor = new SchemaExtractor(targetDb);
        const targetSchema = await targetExtractor.extractSchema();

        // Compare schemas
        console.log(chalk.yellow('🔍 Comparing schemas...'));
        const comparator = new SchemaComparator(sourceSchema, targetSchema, sourceConfig.type);
        const differences = comparator.compare();

        // Generate output
        if (comparator.hasDifferences()) {
          console.log(chalk.green('✅ Schema differences found!'));
          
          // Print summary
          printDifferencesSummary(differences);
          
          if (options.format === 'json') {
            await outputJson(differences, options.output);
          } else {
            await outputSql(differences, sourceConfig.type, options.output);
          }
          
          console.log(chalk.green(`📄 Patch script generated: ${options.output}`));
        } else {
          console.log(chalk.green('✅ No schema differences found. Databases are in sync!'));
        }

      } finally {
        // Clean up connections
        await sourceDb.close();
        await targetDb.close();
      }

    } catch (error) {
      console.error(chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

program
  .command('validate')
  .description('Validate database connections and environment configuration')
  .action(async () => {
    try {
      console.log(chalk.blue('🔧 Validating configuration...'));
      
      validateEnvironment();
      console.log(chalk.green('✅ Environment configuration is valid'));

      // Test connections
      const sourceConfig = {
        type: process.env.SOURCE_DB_TYPE,
        host: process.env.SOURCE_DB_HOST,
        port: parseInt(process.env.SOURCE_DB_PORT),
        user: process.env.SOURCE_DB_USER,
        password: process.env.SOURCE_DB_PASSWORD,
        database: process.env.SOURCE_DB_NAME
      };

      const targetConfig = {
        type: process.env.TARGET_DB_TYPE,
        host: process.env.TARGET_DB_HOST,
        port: parseInt(process.env.TARGET_DB_PORT),
        user: process.env.TARGET_DB_USER,
        password: process.env.TARGET_DB_PASSWORD,
        database: process.env.TARGET_DB_NAME
      };

      console.log(chalk.yellow('Testing source database connection...'));
      const sourceDb = new DatabaseConnection(sourceConfig);
      await sourceDb.connect();
      console.log(chalk.green('✅ Source database connection successful'));
      await sourceDb.close();

      console.log(chalk.yellow('Testing target database connection...'));
      const targetDb = new DatabaseConnection(targetConfig);
      await targetDb.connect();
      console.log(chalk.green('✅ Target database connection successful'));
      await targetDb.close();

      console.log(chalk.green('🎉 All validations passed!'));

    } catch (error) {
      console.error(chalk.red('❌ Validation failed:'), error.message);
      process.exit(1);
    }
  });

function validateEnvironment() {
  const requiredVars = [
    'SOURCE_DB_TYPE', 'SOURCE_DB_HOST', 'SOURCE_DB_PORT', 'SOURCE_DB_USER', 'SOURCE_DB_PASSWORD', 'SOURCE_DB_NAME',
    'TARGET_DB_TYPE', 'TARGET_DB_HOST', 'TARGET_DB_PORT', 'TARGET_DB_USER', 'TARGET_DB_PASSWORD', 'TARGET_DB_NAME'
  ];

  const missing = requiredVars.filter(varName => !process.env[varName]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  // Validate database types
  const supportedTypes = ['mysql', 'mariadb', 'postgres'];
  if (!supportedTypes.includes(process.env.SOURCE_DB_TYPE)) {
    throw new Error(`Unsupported source database type: ${process.env.SOURCE_DB_TYPE}. Supported types: ${supportedTypes.join(', ')}`);
  }
  if (!supportedTypes.includes(process.env.TARGET_DB_TYPE)) {
    throw new Error(`Unsupported target database type: ${process.env.TARGET_DB_TYPE}. Supported types: ${supportedTypes.join(', ')}`);
  }
}

function printDifferencesSummary(differences) {
  console.log(chalk.cyan('\n📋 Schema Differences Summary:'));
  
  // Tables
  if (differences.tables.added.length > 0) {
    console.log(chalk.green(`  ➕ Tables to add: ${differences.tables.added.length}`));
    differences.tables.added.forEach(table => console.log(`     - ${table.name}`));
  }
  
  if (differences.tables.removed.length > 0) {
    console.log(chalk.red(`  ➖ Tables to remove: ${differences.tables.removed.length}`));
    differences.tables.removed.forEach(table => console.log(`     - ${table.name}`));
  }
  
  if (differences.tables.modified.length > 0) {
    console.log(chalk.yellow(`  🔄 Tables to modify: ${differences.tables.modified.length}`));
    differences.tables.modified.forEach(table => {
      console.log(`     - ${table.name}`);
      if (table.changes.columns.added.length > 0) {
        console.log(`       ➕ Add ${table.changes.columns.added.length} column(s)`);
      }
      if (table.changes.columns.removed.length > 0) {
        console.log(`       ➖ Remove ${table.changes.columns.removed.length} column(s)`);
      }
      if (table.changes.columns.modified.length > 0) {
        console.log(`       🔄 Modify ${table.changes.columns.modified.length} column(s)`);
      }
    });
  }

  // Views
  if (differences.views.added.length > 0) {
    console.log(chalk.green(`  ➕ Views to add: ${differences.views.added.length}`));
    differences.views.added.forEach(view => console.log(`     - ${view.view_name}`));
  }
  
  if (differences.views.removed.length > 0) {
    console.log(chalk.red(`  ➖ Views to remove: ${differences.views.removed.length}`));
    differences.views.removed.forEach(view => console.log(`     - ${view.view_name}`));
  }
  
  if (differences.views.modified.length > 0) {
    console.log(chalk.yellow(`  🔄 Views to modify: ${differences.views.modified.length}`));
    differences.views.modified.forEach(view => console.log(`     - ${view.name}`));
  }

  // Indexes
  if (differences.indexes.added.length > 0) {
    console.log(chalk.green(`  ➕ Indexes to add: ${differences.indexes.added.length}`));
  }
  
  if (differences.indexes.removed.length > 0) {
    console.log(chalk.red(`  ➖ Indexes to remove: ${differences.indexes.removed.length}`));
  }

  // Constraints
  if (differences.constraints.added.length > 0) {
    console.log(chalk.green(`  ➕ Constraints to add: ${differences.constraints.added.length}`));
  }
  
  if (differences.constraints.removed.length > 0) {
    console.log(chalk.red(`  ➖ Constraints to remove: ${differences.constraints.removed.length}`));
  }
  
  console.log('');
}

async function outputSql(differences, dbType, outputFile) {
  const generator = new SqlGenerator(differences, dbType);
  const sqlScript = generator.generatePatchScript();
  await fs.writeFile(outputFile, sqlScript, 'utf8');
}

async function outputJson(differences, outputFile) {
  const jsonOutput = JSON.stringify(differences, null, 2);
  await fs.writeFile(outputFile, jsonOutput, 'utf8');
}

// Show help if no command provided
if (process.argv.length === 2) {
  program.help();
}

program.parse();
