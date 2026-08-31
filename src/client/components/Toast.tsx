export type ToastState={message:string;kind:'success'|'error'}|null;
export function Toast({toast}:{toast:ToastState}){return toast?<div className={`toast ${toast.kind}`} role="status">{toast.message}</div>:null}

