// Arithmetic only; no eval/Function and bounded recursion.
export function calculate(expression: unknown): string{
  const s=String(expression).replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/\s/g,'');
  if(s.length>256||!/^[0-9+*/.()-]+$/.test(s))return 'Error';
  let i=0;
  function atom(depth: number): number{if(depth>32)throw Error();if(s[i]==='+'||s[i]==='-'){const sign=s[i++];return (sign==='-'?-1:1)*atom(depth+1);}if(s[i]==='('){i++;const n=sum(depth+1);if(s[i++]!==')')throw Error();return n;}const m=s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);if(!m)throw Error();i+=m[0].length;return Number(m[0]);}
  function product(d: number): number{let n=atom(d);while(s[i]==='*'||s[i]==='/'){const op=s[i++],v=atom(d);n=op==='*'?n*v:n/v;}return n;}
  function sum(d: number): number{let n=product(d);while(s[i]==='+'||s[i]==='-'){const op=s[i++],v=product(d);n=op==='+'?n+v:n-v;}return n;}
  try{const n=sum(0);return i===s.length&&Number.isFinite(n)?String(Number(n.toPrecision(12))):'Error';}catch{return 'Error';}
}
