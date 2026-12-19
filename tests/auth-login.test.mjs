import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("El acceso con codigo no crea usuarios y mantiene la verificacion editorial",()=>{
 const login=read("components/Login.tsx");
 assert.match(login,/shouldCreateUser:false/);
 assert.match(login,/verifyOtp\(\{email:EDITOR_EMAIL,token:code,type:"email"\}\)/);
 assert.match(login,/auth.getUser\(\)/);
 assert.match(login,/email_confirmed_at/);
 assert.match(login,/editorial_is_authorized/);
 assert.match(login,/scope:"local"/);
 assert.match(login,/window.location.assign\("\/"\)/);
 assert.match(read("app/page.tsx"),/await requireEditor\(\)/);
 assert.match(read("app/acceso/page.tsx"),/initialError/);
});
