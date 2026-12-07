(function(){
  document.querySelectorAll('[data-edition-case]').forEach(function(el){
    var btn=el.querySelector('.edition-toggle'); if(!btn)return;
    var touched=false;
    function setOpen(open){el.classList.toggle('is-closed',!open);btn.setAttribute('aria-pressed',String(open));}
    btn.hidden=false;
    btn.addEventListener('click',function(){touched=true;setOpen(el.classList.contains('is-closed'));});
    if('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      setOpen(false);
      var observer=new IntersectionObserver(function(entries){entries.forEach(function(entry){if(entry.isIntersecting){if(!touched)setOpen(true);observer.unobserve(el);}});},{threshold:0.25});
      observer.observe(el);
    }
  });
})();