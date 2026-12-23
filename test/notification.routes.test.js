'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
Object.assign(process.env,{NODE_ENV:'test',DB_NAME:'offline',TEST_DB_NAME:'offline_test',DB_HOST:'127.0.0.1',DB_PORT:'1',DB_USER:'offline',DB_PASSWORD:''});
const app = require('../src/app');
test('notification endpoints require authentication',async()=>{
 const server=http.createServer(app);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try { const response=await fetch(`http://127.0.0.1:${server.address().port}/api/notifications`); assert.equal(response.status,401); }
 finally { await new Promise(resolve=>server.close(resolve)); }
});
