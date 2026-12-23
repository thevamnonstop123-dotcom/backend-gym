'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {normalizeBody,normalizeQuery}=require('../src/validators/trainer.validator');
const {createTrainer,deleteTrainer,listTrainers,getTrainerById}=require('../src/services/trainer.service');
test('trainer validation requires existing staff identifier and supported fields',()=>{
 assert.deepEqual(normalizeBody({staffId:7,specialty:' Strength ',sessionRate:12.5,bio:null,status:'Active'},true),{staffId:7,specialty:'Strength',sessionRate:12.5,bio:null,status:'Active'});
 for(const bad of [{staffId:0,sessionRate:1,status:'Active'},{staffId:7,sessionRate:-1,status:'Active'},{staffId:7,sessionRate:1,status:'Active',fullName:'x'},{staffId:7,sessionRate:true,status:'Active'},{staffId:7,sessionRate:1.123,status:'Active'}]) assert.throws(()=>normalizeBody(bad,true));
 assert.deepEqual(normalizeQuery({page:'2',limit:'8',search:'anna',status:'Active'}),{page:2,limit:8,search:'anna',status:'Active'});
});
test('duplicate staff links including concurrent unique violation become conflict',async()=>{
 const duplicate=Object.assign(new Error('duplicate'),{name:'SequelizeUniqueConstraintError'});
 const models={Staff:{findByPk:async()=>({staffId:7})},Trainer:{create:async()=>{throw duplicate}},sequelize:{transaction:async fn=>fn({})}};
 await assert.rejects(()=>createTrainer({staffId:7,sessionRate:1,status:'Active'},{models}),e=>e.status===409);
 const absent={...models,Staff:{findByPk:async()=>null}};await assert.rejects(()=>createTrainer({staffId:8,sessionRate:1,status:'Active'},{models:absent}),e=>e.status===404);
});
test('restricted deletion is a conflict and never deletes staff',async()=>{
 let staffDeleted=false;const models={Trainer:{findByPk:async()=>({destroy:async()=>{throw Object.assign(new Error('fk'),{name:'SequelizeForeignKeyConstraintError'})}})},Staff:{destroy:async()=>{staffDeleted=true}}};
 await assert.rejects(()=>deleteTrainer(1,{models}),e=>e.status===409);assert.equal(staffDeleted,false);
});
test('trainer role is constrained to authenticated user staff for listing and detail',async()=>{
 let options;const models={Trainer:{findAndCountAll:async o=>(options=o,{rows:[],count:0}),findOne:async o=>(options=o,null)},Staff:{}};
 await listTrainers({page:1,limit:8},{userId:42,role:{name:'Trainer'}},{models}); assert.equal(options.include[0].where.userId,42);
 await assert.rejects(()=>getTrainerById(9,{userId:42,role:{name:'Trainer'}},{models}),e=>e.status===404);assert.equal(options.include[0].where.userId,42);
});
test('create and update return staff-backed identity without editing staff',async()=>{
 const {updateTrainer}=require('../src/services/trainer.service'); const saved=[];
 const staff={staffId:7,fullName:'Existing Person',phone:'09111111111',contactEmail:'staff@example.test'};
 const row={trainerId:3,staffId:7,staff,status:'Active',sessionRate:'100.00',reload:async()=>{},update:async function(values){saved.push(values);Object.assign(this,values)}};
 const models={Staff:{findByPk:async()=>staff},Trainer:{create:async values=>(saved.push(values),row),findByPk:async()=>row},sequelize:{transaction:async fn=>fn({LOCK:{UPDATE:'UPDATE'}})}};
 const created=await createTrainer({staffId:7,specialty:null,sessionRate:100,bio:null,status:'Active'},{models});
 assert.equal(created.fullName,'Existing Person');assert.equal(created.email,'staff@example.test');
 const updated=await updateTrainer(3,{specialty:'Yoga',sessionRate:150,bio:null,status:'Inactive'},{models});
 assert.equal(updated.specialty,'Yoga');assert.equal(updated.fullName,'Existing Person');assert.equal(staff.fullName,'Existing Person');assert.equal(saved[1].staffId,undefined);
});
test('a successful deletion removes the trainer profile only',async()=>{
 let profileDeleted=false,staffDeleted=false;const models={Trainer:{findByPk:async()=>({destroy:async()=>{profileDeleted=true}})},Staff:{destroy:async()=>{staffDeleted=true}}};
 await deleteTrainer(1,{models});assert.equal(profileDeleted,true);assert.equal(staffDeleted,false);
});
test('simultaneous trainer creation maps the database unique constraint to one conflict',async()=>{
 let linked=false;const staff={staffId:7,fullName:'Existing',phone:null,contactEmail:null};
 const models={Staff:{findByPk:async()=>staff},Trainer:{create:async values=>{
   await new Promise(resolve=>setImmediate(resolve));
   if(linked)throw Object.assign(new Error('duplicate'),{name:'SequelizeUniqueConstraintError'});
   linked=true;return {trainerId:1,...values,staff,reload:async()=>{}};
 }},sequelize:{transaction:async fn=>fn({LOCK:{UPDATE:'UPDATE'}})}};
 const values={staffId:7,specialty:null,sessionRate:10,bio:null,status:'Active'};
 const results=await Promise.allSettled([createTrainer(values,{models}),createTrainer(values,{models})]);
 assert.deepEqual(results.map(r=>r.status).sort(),['fulfilled','rejected']);
 assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
});
