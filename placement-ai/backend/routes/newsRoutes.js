import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
import Student from "../models/Student.js";
import Faculty from "../models/Faculty.js";
const router = express.Router();
const feeds = {
 all:["https://techcrunch.com/feed/","https://www.theverge.com/rss/index.xml","https://feeds.arstechnica.com/arstechnica/index"],
 ai:["https://news.google.com/rss/search?q=artificial+intelligence+OR+generative+AI&hl=en-IN&gl=IN&ceid=IN:en"],
 emerging:["https://news.google.com/rss/search?q=emerging+technology+OR+quantum+computing+OR+robotics&hl=en-IN&gl=IN&ceid=IN:en"],
 cybersecurity:["https://news.google.com/rss/search?q=cybersecurity+OR+data+breach&hl=en-IN&gl=IN&ceid=IN:en"],
 software:["https://news.google.com/rss/search?q=software+development+OR+cloud+computing+OR+DevOps&hl=en-IN&gl=IN&ceid=IN:en"],
 industry:["https://news.google.com/rss/search?q=technology+industry+OR+startup+OR+IT+jobs&hl=en-IN&gl=IN&ceid=IN:en"],
 current:["https://news.google.com/rss/search?q=India+current+affairs+science+technology&hl=en-IN&gl=IN&ceid=IN:en"]
};
const decode=v=>(v||"").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&nbsp;|&#160;|&#xA0;/gi," ").trim();
const tag=(xml,name)=>decode(xml.match(new RegExp("<"+name+"[^>]*>([\\s\\S]*?)</"+name+">","i"))?.[1]||"");
const departmentTopics = {
 CSE:["computer science","software engineering","artificial intelligence","machine learning","cybersecurity","cloud computing","data science","programming"],
 IT:["information technology","software development","cloud computing","cybersecurity","networking","DevOps","data engineering"],
 ENTC:["electronics","semiconductors","telecommunications","5G","embedded systems","IoT","VLSI","signal processing"],
 Mechanical:["mechanical engineering","robotics","automation","manufacturing","3D printing","automotive engineering","thermal engineering"],
 Electrical:["electrical engineering","power systems","renewable energy","smart grid","electric vehicles","energy storage"],
 Civil:["civil engineering","construction technology","infrastructure","structural engineering","smart cities","sustainable materials"],
 Chemical:["chemical engineering","process engineering","green chemistry","materials science","industrial biotechnology"],
 Instrumentation:["instrumentation engineering","industrial automation","control systems","sensors","PLC","SCADA"],
 Textile:["textile engineering","technical textiles","fabric innovation","sustainable fashion","textile manufacturing"]
};
const departmentFeed = (branch, category) => {
 const key=String(branch||"").trim().toLowerCase();
 const matched=Object.keys(departmentTopics).find(name=>name.toLowerCase()===key);
 const topics=departmentTopics[matched]||[String(branch||"engineering")+" engineering"];
 const categoryTopics={ai:["artificial intelligence","machine learning","generative AI"],emerging:["emerging technology","research","innovation"],cybersecurity:["cybersecurity","security"],software:["software","cloud computing","DevOps"],industry:["industry","startup","jobs"],current:["engineering","science","technology","India"]};
 const selected=category==="all"?topics:[...new Set([...topics,...(categoryTopics[category]||[])])];
 return "https://news.google.com/rss/search?q="+encodeURIComponent("("+selected.map(topic=>'"'+topic+'"').join(" OR ")+") (research OR technology OR innovation OR industry)")+"&hl=en-IN&gl=IN&ceid=IN:en";
};
router.get("/",protect,authorize("student","faculty"),async(req,res)=>{
 const category=feeds[req.query.category]?req.query.category:"all";
 let selectedFeeds=feeds[category];
 let departments=[];
 if(req.user.role==="faculty"){
  // Faculty accounts live in the Faculty collection. They were migrated out
  // of Student while preserving their _id, so resolve faculty JWTs here.
  const faculty=await Faculty.findById(req.user.id).select("role branch branches").lean();
  if(!faculty||faculty.role!=="faculty")return res.status(403).json({message:"Faculty access required."});
  departments=[...new Set([...(faculty.branches||[]),faculty.branch].filter(Boolean))];
  if(!departments.length)return res.status(400).json({message:"No department is assigned to your faculty account."});
  selectedFeeds=departments.map(department=>departmentFeed(department,category));
 }
 const results=await Promise.allSettled(selectedFeeds.map(async url=>{
  const response=await fetch(url,{headers:{"User-Agent":"Placement360News/1.0"},signal:AbortSignal.timeout(9000)});
  if(!response.ok)throw new Error("Feed unavailable");
  const xml=await response.text();
  return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map(match=>{
   const item=match[1],link=tag(item,"link")||item.match(/<link[^>]*href=["']([^"']+)/i)?.[1]||"";
   let source=tag(item,"source");try{source=source||new URL(link).hostname.replace(/^www\./,"")}catch{source=source||"News source"}
   return {title:tag(item,"title"),link,description:tag(item,"description").replace(/<[^>]+>/g," ").slice(0,260),publishedAt:tag(item,"pubDate"),source};
  }).filter(item=>item.title&&/^https?:\/\//i.test(item.link));
 }));
 const articles=results.flatMap(r=>r.status==="fulfilled"?r.value:[]).sort((a,b)=>new Date(b.publishedAt||0)-new Date(a.publishedAt||0)).slice(0,50);
 if(!articles.length)return res.status(502).json({message:"Technology news is temporarily unavailable. Please try again shortly."});
 res.set("Cache-Control","private, max-age=300").json({articles,category,departments,updatedAt:new Date().toISOString()});
});
export default router;
