for(const button of document.querySelectorAll('[data-copy]')){
 const label=button.textContent
 button.onclick=async()=>{
 const source=document.getElementById(button.dataset.copy)
 try{await navigator.clipboard.writeText(source.textContent);button.textContent=button.closest('[lang=he]')?'הועתק ✓':'Copied ✓'}
 catch{const range=document.createRange();range.selectNodeContents(source);getSelection().removeAllRanges();getSelection().addRange(range);button.textContent=button.closest('[lang=he]')?'העתק את הבחירה':'Copy selection'}
 setTimeout(()=>button.textContent=label,2200)
 }
}

document.querySelector('a[href="#he"]').onclick=()=>document.getElementById('he').open=true
function currentMarket(){document.getElementById('pmReferral').href='https://polymarket.com/event/btc-updown-5m-'+Math.floor(Date.now()/300000)*300+'?r=Edeb'}
currentMarket();setInterval(currentMarket,1000)
