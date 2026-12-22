'use strict';

function dataType(key) {
  const type = (...args) => ({
    key,
    args,
    ...(key === 'ENUM' ? { values: args } : {})
  });
  type.key = key;
  type.UNSIGNED = { key: `${key}.UNSIGNED`, args: [] };
  return type;
}

const Sequelize = Object.fromEntries(
  [
    'BIGINT',
    'BOOLEAN',
    'DATE',
    'DATEONLY',
    'DECIMAL',
    'ENUM',
    'INTEGER',
    'JSON',
    'STRING',
    'TEXT',
    'TIME',
    'TINYINT'
  ].map((key) => [key, dataType(key)])
);

Sequelize.literal = (sql) => ({ key: 'LITERAL', sql });

async function runMigration(migration, existingTables = []) {
  const calls = [];
  const queryInterface = new Proxy(
    { showAllTables: async () => existingTables, sequelize: { query: async () => [{ charset: 'utf8mb4', collation: 'utf8mb4_general_ci' }] } },
    {
      get(target, property) {
        if (property in target) return target[property];
        return async (...args) => calls.push({ method: property, args });
      }
    }
  );

  await migration.up(queryInterface, Sequelize);
  return calls;
}

function tableDefinition(calls, tableName) {
  const create = calls.find(
    (call) => call.method === 'createTable' && call.args[0] === tableName
  );
  if (!create) throw new Error(`No createTable call for ${tableName}`);
  return create.args[1];
}

function typeInfo(column) {
  const type = column.type;
  return typeof type === 'function' ? { key: type.key, args: [] } : type;
}

module.exports = { runMigration, tableDefinition, typeInfo };
