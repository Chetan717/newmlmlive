import test from 'node:test';
import assert from 'node:assert/strict';
import {graphicLinks, rememberTile, rememberedTile, initialDetails, canDownloadDetails, validAmount, profileOnly} from '../src/utils/designFlow.js';
import {buildEditorTemplateSeed, getEditorGraphicSelectionKey} from '../src/utils/editorTemplateSelection.js';
import {isEditorTemplateSeedForSelection} from '../src/utils/editorTemplateList.js';
import {getAppBackTarget} from '../src/utils/appBackNavigation.js';

const profile={fullName:'Test Name',designation:'Rank',mobile:'+91 90000 00000'};
const tile = {id:'one', type:'Bonanza', MainType:'MLM', Company:'a', Subtype:'Trip',templateAccess:'premium'};
test('Gallery preserves every usable graphic and the exact selected image or video beyond item 20',()=>{
  const videos=[{videoUrl:'clip1'},{backgroundVideoUrl:'clip2'}];
  const images=Array.from({length:39},(_,idx)=>({id:idx,url:'asset'+idx}));
  const template={...tile,GraphicsLink:[null,...images,{},...videos,{url:'  '}]};
  const links=graphicLinks(template);
  assert.equal(links.length,41);
  rememberTile(template,tile,'a');
  assert.equal(rememberedTile(tile,'a').id,'one');
  assert.equal(rememberedTile(tile,'b'),null);
  assert.equal(rememberedTile({...tile,id:'other'},'a'),null);
  for (const selectedGraphic of [images[35],...videos]) {
    const seed=buildEditorTemplateSeed({template:{...tile,GraphicsLink:links},companyId:'a',selectedGraphic,maxItems:links.length});
    assert.equal(seed.templateAccess,'premium');
    assert.deepEqual(seed.items[0],selectedGraphic);
    assert.equal(seed.items.length,41);
    assert.equal(seed.selectedGraphicKey,getEditorGraphicSelectionKey(selectedGraphic,'one'));
    assert.ok(isEditorTemplateSeedForSelection(seed,{type:tile.type,mainType:tile.MainType,subType:tile.Subtype,companyId:'a'}));
  }
  assert.equal(getAppBackTarget('/editor',tile,{editorBackTarget:'/mlmform'}),'/mlmform');
  assert.equal(getAppBackTarget('/mlmform',tile,{}),'/');
});
const defaultData=t=>initialDetails(t,profile,{Filter:false});
const valid=(t,d,img='real-photo',show=true)=>canDownloadDetails(t,d,img,show);
test('Profile-only posters require a complete profile and real portrait, respect the show-mobile setting',()=>{
  for(const type of ['Festival','Today_Trending','Product','Good_Morning','ThankYou_Banner_B','Motivational','Greeting_Wishes']){
    const t={type};
    assert.ok(profileOnly(type));
    assert.equal(valid(t,null),false);
    const d=defaultData(t);
    assert.equal(d.contact.mobile,'9000000000');
    assert.ok(valid(t,d));
    assert.ok(!valid(t,d,''));
    d.contact.mobile='123';
    assert.ok(!valid(t,d));
    assert.ok(valid(t,d,'photo',false));
    d.contact.name='  ';
    assert.ok(!valid(t,d,'photo',false));
  }
});
test('Guide photos and text never become valid input. Team and self are checked separately',()=>{
  for(const type of ['Bonanza_Premium','Bonanza','Domestic_Trip','Anniversary_Birthday','Rank_Promotion','Rank_Promotion_B','Capping','Welcome_Closing','Training','Income','Achievements','Achievements_B']){
    const t={id:'tile',type,Subtype:type==='Welcome_Closing'?'WELCOME':''};
    const d=defaultData(t);
    assert.deepEqual(d.form.achiever,{});
    assert.ok(!valid(t,d));
    d.form.achiever={name:'A',city:'Delhi'};
    assert.ok(!valid(t,d));
    d.form.achiever.image='uploaded';
    if(['Rank_Promotion','Rank_Promotion_B','Capping'].includes(type)){
      assert.ok(!valid(t,d));d.form.achiever.amount='502.5';
    }
    if(type==='Income'){assert.ok(!valid(t,d));d.income={noOfDay:'3',amount:'700'};}
    if(type==='Training'){assert.ok(!valid(t,d));d.form.selectedDate='1 JAN 2027';}
    if(type==='Achievements'){delete d.form.achiever.image;d.achievement={name:'TV',price:'8000',mainImage:'real'};}
    if(type==='Achievements_B'){
      d.form.award={nameDesignUrl:'title',achievementDesignUrl:'gift'};
      d.form.awardTemplateId='other';assert.ok(!valid(t,d));d.form.awardTemplateId=t.id;
    }
    assert.ok(valid(t,d),type);
    d.form.tab='self'; assert.ok(!valid(t,d));
    d.form.promoter={name:'Self',role:'Leader',mobile:'9000000000',image:'real'};
    assert.ok(valid(t,d),type);
  }
  for (const v of ['','.',undefined,'a','1.2.3']) assert.ok(!validAmount(v));
});
test('Meeting requires chief, date, team and applicable venue details',()=>{
  for(const type of ['Meeting','General_Meeting']){
    const t={type}, d=defaultData(t);
    const m=d.meeting;
    assert.equal(m.hostMode,'none');
    assert.ok(!valid(t,d));
    Object.assign(m,{teamName:'Team',date:'1',time:'12',chiefName:'A',chiefDesignation:'Leader',chiefImage:'photo',meetingMode:'online',platformType:'zoom'});
    assert.ok(!valid(t,d));m.meetingId='123';m.meetingPassword='123';assert.ok(valid(t,d));
    m.meetingMode='offline';assert.ok(!valid(t,d));m.address1='City';m.address2='Street';assert.ok(valid(t,d));
  }
});
