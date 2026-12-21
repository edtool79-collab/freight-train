for(const button of document.querySelectorAll('[data-copy]')){
 const label=button.textContent
 button.onclick=async()=>{
 const source=document.getElementById(button.dataset.copy)
 try{await navigator.clipboard.writeText(source.textContent);button.textContent='Copied ✓ · הועתק'}
 catch{const range=document.createRange();range.selectNodeContents(source);getSelection().removeAllRanges();getSelection().addRange(range);button.textContent='Copy selection · העתק את הבחירה'}
 setTimeout(()=>button.textContent=label,2200)
 }
}
