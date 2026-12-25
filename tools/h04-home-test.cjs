const {pick}=require('../android/app/src/main/assets/living/h04-next.js');
const assert=require('assert');
const todos=[{id:1,title:'普通',done:false},{id:2,title:'逾期',done:false,dueDate:'2026-12-20'},{id:3,title:'完成',done:true,dueDate:'2026-12-01'}];
assert.equal(pick(todos,'2026-12-25').todo.id,2);
assert.match(pick(todos,'2026-12-25').reason,/逾期/);
assert.equal(pick(todos,'2026-12-25',[2]).todo.id,1);
assert.equal(pick([],'2026-12-25'),null);
console.log('h04-home-test PASS 4/4');
