import { Link, useLocation, useNavigate } from "react-router-dom";
import "./StudentSidebar.css";
const links=[{to:"/faculty-dashboard",label:"Department Overview",icon:"⌂"},{to:"/news",label:"Tech News & Current Affairs",icon:"▤"}];
export default function FacultySidebar(){
 const location=useLocation(),navigate=useNavigate();
 const logout=()=>{localStorage.removeItem("token");localStorage.removeItem("user");navigate("/login",{replace:true});};
 return <aside className="p360-student-sidebar p360-faculty-sidebar" aria-label="Faculty navigation">
  <Link to="/faculty-dashboard" className="p360-student-brand">Placement<span>360</span><small>FACULTY PORTAL</small></Link>
  <p className="p360-student-sidebar-label">WORKSPACE</p><nav>{links.map(link=><Link key={link.to} to={link.to} className={location.pathname===link.to?"active":""} aria-current={location.pathname===link.to?"page":undefined}><span aria-hidden="true">{link.icon}</span>{link.label}</Link>)}</nav>
  <div className="p360-student-sidebar-bottom"><div><b>Faculty workspace</b><p>Support student progress and stay informed.</p></div><button onClick={logout}>↪ Log out</button></div>
 </aside>;
}
