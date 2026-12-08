// R004: compare private local Studio render receipt with independently inspected delivery and media.
// A matching receipt is technical provenance, NOT final author approval or authenticated platform identity.
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const keys='approvalVerified,assignmentDigest,automaticPublication,automaticSpend,date,deliveryHash,frames,openingFrames,planBaseDigest,schema,scriptHash,status,videoSha256,voiceDelayFrames,voiceHash';
export function verifyStudioBinding(preflight,receipt){
 const fail=reason=>({status:'blocked',reason,technicalBindingMatched:false,approvalVerified:false,learningAllowed:false});
 if(!preflight?.formatValid)return fail('MEDIA_FORMAT');
 if(!receipt||typeof receipt!=='object'||Array.isArray(receipt)||Object.keys(receipt).sort().join(',')!==keys)return fail('RECEIPT_FIELDS');
 if(receipt.schema!=='pqd-studio-render-binding-v1'||receipt.status!=='RENDERED_PRIVATE_NOT_APPROVED'||receipt.approvalVerified!==false||receipt.automaticPublication!==false||receipt.automaticSpend!==false)return fail('RECEIPT_STATUS');
 if(!['deliveryHash','scriptHash','videoSha256','voiceHash','assignmentDigest','planBaseDigest'].every(k=>hex(receipt[k]))||receipt.frames!==1800||receipt.openingFrames!==150||receipt.voiceDelayFrames!==0)return fail('RECEIPT_FORMAT');
 if(!['date','deliveryHash','scriptHash','videoSha256'].every(k=>receipt[k]===preflight[k]))return fail('RECEIPT_MISMATCH');
 return {status:'awaiting_author_approval',technicalBindingMatched:true,approvalVerified:false,learningAllowed:false};
}
