import {useCallback,useEffect,useState} from "react";
import {apiRequest} from "../services/api";
import StudentSidebar from "../components/StudentSidebar";
import FacultySidebar from "../components/FacultySidebar";
import "./TechNews.css";
import EmptyState from "../components/ui/EmptyState";
const categories=[["all","Latest"],["ai","AI & GenAI"],["emerging","Emerging Tech"],["cybersecurity","Cybersecurity"],["software","Software & Cloud"],["industry","IT Industry"],["current","Current Affairs"]];
export default function TechNews(){
 const role=JSON.parse(localStorage.getItem("user")||"{}")?.role;
 const [category,setCategory]=useState("all"),[articles,setArticles]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[updatedAt,setUpdatedAt]=useState(""),[departments,setDepartments]=useState([]);
 const load=useCallback(async(selected=category)=>{setLoading(true);setError("");try{const data=await apiRequest("/news?category="+encodeURIComponent(selected));setArticles(data.articles||[]);setUpdatedAt(data.updatedAt||"");setDepartments(data.departments||[]);}catch(e){setError(e.message||"Unable to load news.");}finally{setLoading(false);}},[category]);
 useEffect(()=>{load(category);},[category]);
 return <div className="p360-news-layout">{role==="faculty"?<FacultySidebar/>:<StudentSidebar/>}<main className="p360-news-main">
  <header className="p360-news-heading"><div><p className="p360-news-kicker">STAY INFORMED</p><h1>Tech News & Current Affairs</h1><p>{role==="faculty"?"Engineering news and current affairs are tailored to your assigned department(s).":"Follow emerging technologies, industry developments and current affairs from published news sources."}</p>{role==="faculty"&&departments.length>0&&<div className="p360-news-departments"><span>Department feed</span>{departments.map(department=><b key={department}>{department}</b>)}</div>}</div><button onClick={()=>load(category)} disabled={loading}>↻ Refresh</button></header>
  <nav className="p360-news-filters" aria-label="News categories">{categories.map(([value,label])=><button key={value} className={category===value?"active":""} onClick={()=>setCategory(value)}>{label}</button>)}</nav>
  <p className="p360-news-updated">{updatedAt&&!loading?`Feed refreshed ${new Date(updatedAt).toLocaleString()}`:"\u00a0"}</p>
  {error&&<div className="p360-news-error" role="alert">{error}<button onClick={()=>load(category)}>Try again</button></div>}
  {loading?<div className="p360-news-grid">{[1,2,3,4,5,6].map(n=><div className="p360-news-skeleton" key={n}/>)}</div>:!error&&articles.length===0?<EmptyState icon="▤" title="No articles right now" description="There is nothing in this category yet. Try another category or refresh later." />:<section className="p360-news-grid">{articles.map((item,index)=><article className="p360-news-card" key={item.link||index}><div className="p360-news-meta"><span>{item.source}</span><time>{item.publishedAt?new Date(item.publishedAt).toLocaleDateString():"Recent"}</time></div><h2>{item.title}</h2>{item.description&&<p>{item.description}</p>}<a href={item.link} target="_blank" rel="noopener noreferrer">Read original article ↗</a></article>)}</section>}
  <p className="p360-news-disclaimer">Articles are provided by external publishers. Open the original source for the full report and context.</p>
 </main></div>;
}
