import { useEffect, useState } from 'react';
export function useDebounced<T>(value:T, delay=250){ const [next,setNext]=useState(value); useEffect(()=>{const id=setTimeout(()=>setNext(value),delay);return()=>clearTimeout(id)},[value,delay]);return next; }

