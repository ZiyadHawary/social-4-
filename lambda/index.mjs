// Attach to S3 ObjectCreated for this bucket. Reject oversize uploads.
import {S3Client,DeleteObjectCommand} from "@aws-sdk/client-s3"
const s3=new S3Client({})
export async function handler(event){
for(const {s3:record} of event.Records){
if(record.bucket.name!==process.env.S3_BUCKET)throw Error("Unexpected bucket")
const Key=decodeURIComponent(record.object.key.replace(/\+/g," "))
if(record.object.size>5*1024*1024)await s3.send(new DeleteObjectCommand({Bucket:record.bucket.name,Key}))
}
}
