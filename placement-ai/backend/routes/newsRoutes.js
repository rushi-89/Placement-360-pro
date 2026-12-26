import express from "express";
import { protect, authorize } from "../middleware/authMiddleware.js";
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
const decode=v=>(v||"").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim();
const tag=(xml,name)=>decode(xml.match(new RegExp("<"+name+"[^>]*>([\\s\\S]*?)</"+name+">","i"))?.[1]||"");
router.get("/",protect,authorize("student","faculty"),async(req,res)=>{
 const category=feeds[req.query.category]?req.query.category:"all";
 const results=await Promise.allSettled(feeds[category].map(async url=>{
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
 res.set("Cache-Control","private, max-age=300").json({articles,category,updatedAt:new Date().toISOString()});
});
export default router;
