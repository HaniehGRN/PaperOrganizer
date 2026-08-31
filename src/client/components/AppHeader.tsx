import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export function AppHeader(){
 const [open,setOpen]=useState(false);const ref=useRef<HTMLDivElement>(null);const location=useLocation();
 useEffect(()=>setOpen(false),[location.pathname,location.search]);
 useEffect(()=>{const outside=(event:MouseEvent)=>{if(!ref.current?.contains(event.target as Node))setOpen(false)};const keys=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(false)};document.addEventListener('mousedown',outside);document.addEventListener('keydown',keys);return()=>{document.removeEventListener('mousedown',outside);document.removeEventListener('keydown',keys)}},[]);
 return <header className="app-header"><Link className="topbar-brand" to="/" aria-label="Paper Organizer home"><span className="brand-mark">P</span><span><strong>Paper Organizer</strong><small>Research library</small></span></Link><div className="nav-menu" ref={ref}><button className="nav-menu-trigger" onClick={()=>setOpen(value=>!value)} aria-expanded={open} aria-haspopup="menu"><Menu size={17}/><span>Menu</span><ChevronDown size={14}/></button>{open&&<nav className="nav-menu-popover" aria-label="Main navigation" role="menu"><Link role="menuitem" to="/papers">All Papers</Link><Link role="menuitem" to="/search">Search</Link><Link role="menuitem" to="/backup">Backup & Restore</Link></nav>}</div></header>
}
