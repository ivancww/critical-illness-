const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const box={URL};vm.createContext(box);vm.runInContext(fs.readFileSync(path.join(__dirname,'../recruit-return.js'),'utf8'),box);
const resolve=box.RecruitReturn.resolve;
test('only exact AVA Front End context resolves to fixed Recruit destination',()=>{
 const base='https://ivancww.github.io/medical/?avaEntry=frontend&avaFrom=recruit&avaRecruitPage=ava-method';
 assert.equal(resolve(base),'https://ivancww.github.io/recruit/?avaEntry=frontend&avaResume=1&avaPage=ava-method');
 for(const bad of [base.replace('ivancww.github.io','evil.example'),base.replace('/medical/','/medical-evil/'),base.replace('frontend','admin'),base.replace('frontend','user'),base.replace('ava-method','https://evil.example'),base.replace('&avaFrom=recruit',''), 'javascript:alert(1)'])assert.equal(resolve(bad),null);
});

test('four deployed destinations and index entries accept only fixed navigation',()=>{
 for(const app of ['medical','critical-illness-','5pay-saving-plan','everbliss']){
  for(const suffix of ['/','/index.html']){
   const value=resolve(`https://ivancww.github.io/${app}${suffix}?avaEntry=frontend&avaFrom=recruit&avaRecruitPage=ava-method&returnUrl=https://evil.example`);
   assert.equal(value,'https://ivancww.github.io/recruit/?avaEntry=frontend&avaResume=1&avaPage=ava-method');
  }
 }
});
