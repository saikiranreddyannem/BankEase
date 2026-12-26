// Local sample user, created once through the same APIs used by React.
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
const file='.local/demo-password'
if(fs.existsSync(file))throw Error('Sample credentials already exist. Use the existing demo.')
const email='demo@bankease.test', password=randomUUID()
let cookie='', token=''
async function api(path,body){
 const r=await fetch('http://127.0.0.1:8091/api/'+path,{headers:{cookie,'X-CSRF-TOKEN':token,'Content-Type':body instanceof URLSearchParams?'application/x-www-form-urlencoded':'application/json'},method:body?'POST':'GET',body:body instanceof URLSearchParams?body:JSON.stringify(body)})
 const session=r.headers.get('set-cookie')
 if(session)cookie=session.split(';')[0]
 if(!r.ok)throw new Error(path+' '+r.status)
 const text=await r.text()
 return text?JSON.parse(text):null
}
token=(await api('csrf')).token
await api('register',{email,password,dob:'2001-03-10',profile:{first_name:'Sai',last_name:'Demo',phone_number:'0000000000',address:'Example Street',city:'Demo City',state:'Demo State',postal_code:'000000'}})
fs.writeFileSync(file,password,{mode:0o600,flag:'wx'})
await api('login',new URLSearchParams({email,password}))
token=(await api('csrf')).token
const [savings]=await api('accounts')
const current=await api('accounts',{type:'CURRENT'})
for(const [kind,amount] of [['DEPOSIT','15000'],['TRANSFER','2500'],['WITHDRAWAL','800'],['DEPOSIT','5000'],['TRANSFER','1550'],['DEPOSIT','7200'],['WITHDRAWAL','420.50']]){
 await api('payments',{kind,amount,accountId:savings.accountId,requestKey:randomUUID(),recipient:kind==='TRANSFER'?current.accountNumber:undefined})
}
console.log('Demo ready', (await api('accounts')).map(a=>a.balance))
await api('logout',{})
