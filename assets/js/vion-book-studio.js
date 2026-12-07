/* VION product studio. Only enhances product pages; no external library. */
(function(){
"use strict";
if(window.__vionBookStudio)return;window.__vionBookStudio=true;
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
var labels={
zh:{standard:"标准版",collector:"典藏版",front:"正面",spine:"书脊",back:"背面",open:"打开书籍",close:"合上书籍",turn:"翻下一页",prev:"翻回上一页",drag:"拖动旋转 · 滚动预览",concept:"交互模型 · 概念设计 · 尚未生产",unbox:"打开典藏礼盒",rebox:"合上典藏礼盒",caseNote:"礼盒、证书和数字藏品为设计概念，尚未发行。",vault:"VION VAULT / GENESIS 001 · 计划随指定限量商品提供数字珍藏；无区块链、交易或收益承诺。",inside:"内页预览 / 概念排版"},
en:{standard:"Genesis",collector:"Collector's",front:"Front",spine:"Spine",back:"Back",open:"Open book",close:"Close book",turn:"Next page",prev:"Previous page",drag:"Drag to rotate · scroll to explore",concept:"Interactive concept · not yet produced",unbox:"Open collector case",rebox:"Close collector case",caseNote:"Case, certificate and digital artwork are unissued design concepts.",vault:"VION VAULT / GENESIS 001 · digital collectible planned for eligible limited products; no blockchain, trading or return promises.",inside:"Interior preview / concept layout"},
ja:{standard:"標準版",collector:"限定版",front:"表紙",spine:"背表紙",back:"裏表紙",open:"本を開く",close:"本を閉じる",turn:"次のページ",prev:"前のページ",drag:"ドラッグで回転・スクロールで表示",concept:"インタラクティブな構想・未製造",unbox:"限定ケースを開く",rebox:"ケースを閉じる",caseNote:"ケース・証明書・デジタルアートは未発行の構想です。",vault:"VION VAULT / GENESIS 001 · 対象限定商品のデジタル記念品を計画中。ブロックチェーン・取引・収益保証なし。",inside:"本文プレビュー・構想レイアウト"}
};
function lang(){try{return window.JOLang?window.JOLang.get():localStorage.getItem("japanoffer_lang")||document.documentElement.lang}catch(e){return "zh"}}
function words(){var l=String(lang()).slice(0,2);return labels[l]||labels.zh}
var logo='<img src="/assets/images/vion-logo.svg" alt="" aria-hidden="true">';
var sample1="It's not that I don't want to do it; it's just that I'm not entirely sure whether it's worth spending so much time on something that might not work out.";
var sample2="What I don't quite understand is why people are willing to spend so much money on things they don't actually need.";
function button(action){return '<button class="vbs-control" type="button" data-vbs-action="'+action+'"></button>'}
var hero=document.querySelector(".vion-hero .vion-book-photo")||document.querySelector(".vion-book-photo");
var book,caseWrap,caseBox,active=false,turned=false,edition="standard",manual=false;
function refresh(){
 var t=words();
 if(book){book.querySelectorAll("[data-vbs-action]").forEach(function(b){var a=b.dataset.vbsAction;b.textContent=a==="open"?(active?t.close:t.open):a==="turn"?(turned?t.prev:t.turn):t[a];if(a==="standard"||a==="collector")b.setAttribute("aria-pressed",String(edition===a));if(a==="open")b.setAttribute("aria-pressed",String(active));if(a==="turn"){b.disabled=!active;b.setAttribute("aria-pressed",String(turned))}});
 book.querySelector(".vbs-caption").textContent=t.concept;book.querySelector(".vbs-stage-label").textContent=t.drag;book.querySelectorAll("[data-vbs-inside]").forEach(function(x){x.textContent=t.inside})}
 if(caseBox){caseWrap.querySelector("[data-vbs-case-toggle]").textContent=caseBox.classList.contains("is-open")?t.rebox:t.unbox;caseWrap.querySelector(".vbs-caption").textContent=t.caseNote;caseWrap.querySelector(".vbs-vault-note").textContent=t.vault;caseWrap.querySelector(".vbs-vault-link").textContent=({zh:"探索数字珍藏馆 →",en:"Explore VION VAULT →",ja:"デジタルコレクションを見る →"})[String(lang()).slice(0,2)]||"VION VAULT →"}
}
function modelPose(yaw,pitch){book.style.setProperty("--yaw",yaw+"deg");book.style.setProperty("--pitch",pitch+"deg")}
function setOpen(on){active=on;turned=false;book.classList.toggle("is-open",on);book.classList.remove("is-turned");if(on){book.style.removeProperty("--yaw");book.style.removeProperty("--pitch")}else modelPose(-22,7);refresh()}
if(hero&&window.CSS&&CSS.supports("transform-style","preserve-3d")){
 book=document.createElement("div");book.className="vbs";book.dataset.edition="standard";
 book.innerHTML='<div class="vbs-tabs" role="group" aria-label="Editions">'+button("standard")+button("collector")+'</div><div class="vbs-stage" aria-label="Interactive three-dimensional book concept"><div class="vbs-scene" aria-hidden="true"><div class="vbs-face vbs-back">VION / 001</div><div class="vbs-spine"><span>VION · ENGLISH 3000</span></div><div class="vbs-edge"></div><div class="vbs-top"></div><div class="vbs-page"><span class="vbs-page-no">0002 / DAY 1</span><p>'+sample2+'</p><small>What I don’t quite understand is why…</small><small data-vbs-inside></small></div><div class="vbs-leaf"><span class="vbs-page-no">0001 / DAY 1</span><p>'+sample1+'</p><small>It’s not that…; it’s just that…</small><small data-vbs-inside></small></div><div class="vbs-cover"><div class="vbs-cover-front"><span class="vbs-micro">LANGUAGE SERIES / 001</span>'+logo+'<strong>ENGLISH<b>3000</b></strong><span class="vbs-micro vbs-edition-label">GENESIS EDITION</span><span class="vbs-micro vbs-rule">SPEAK BEYOND BOUNDARIES.</span></div><div class="vbs-cover-inside"></div></div></div><span class="vbs-stage-label"></span><span class="vbs-stage-label">VION / 001</span></div><div class="vbs-controls" role="group" aria-label="Book viewing controls">'+["front","spine","back","open","turn"].map(button).join("")+'</div><p class="vbs-caption"></p>';
 hero.removeAttribute("role");hero.removeAttribute("aria-label");hero.replaceChildren(book);
 book.addEventListener("click",function(e){var b=e.target.closest("[data-vbs-action]");if(!b)return;var a=b.dataset.vbsAction;manual=true;
 if(a==="standard"||a==="collector"){edition=a;book.dataset.edition=a;book.querySelector(".vbs-edition-label").textContent=a==="collector"?"COLLECTOR'S EDITION":"GENESIS EDITION";refresh();return}
 if(a==="open"){setOpen(!active);return}if(a==="turn"){if(active){turned=!turned;book.classList.toggle("is-turned",turned);refresh()}return}
 setOpen(false);modelPose(a==="front"?0:a==="spine"?-90:180,5);
 });
 var stage=book.querySelector(".vbs-stage"),start=null,yaw=-22,pitch=7;
 stage.addEventListener("pointerdown",function(e){if(active||e.button!==0||!e.isPrimary)return;manual=true;var s=getComputedStyle(book);yaw=parseFloat(s.getPropertyValue("--yaw"))||0;pitch=parseFloat(s.getPropertyValue("--pitch"))||0;start={x:e.clientX,y:e.clientY,yaw:yaw,pitch:pitch,id:e.pointerId,touch:e.pointerType==="touch",locked:e.pointerType!=="touch"};if(start.locked){stage.setPointerCapture(e.pointerId);book.classList.add("dragging")}});
 stage.addEventListener("pointermove",function(e){if(!start||start.id!==e.pointerId)return;var dx=e.clientX-start.x,dy=e.clientY-start.y;if(!start.locked){if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>8){start=null;return}if(Math.abs(dx)<9)return;start.locked=true;stage.setPointerCapture(e.pointerId);book.classList.add("dragging")}modelPose(start.yaw+dx*.8,Math.max(-24,Math.min(24,start.pitch-(start.touch?0:dy*.35))))});
 function finish(e){if(start&&start.id===e.pointerId){start=null;book.classList.remove("dragging")}}
 stage.addEventListener("pointerup",finish);stage.addEventListener("pointercancel",finish);stage.addEventListener("lostpointercapture",finish);
 var scheduled=false;
 function scrollPose(){scheduled=false;if(manual||active||reduced.matches)return;var r=stage.getBoundingClientRect(),h=window.innerHeight||800;if(r.bottom<0||r.top>h)return;var p=Math.max(0,Math.min(1,(h-r.top)/(h+r.height)));modelPose(-35+p*72,9-p*8)}
 window.addEventListener("scroll",function(){if(!scheduled&&!manual&&!reduced.matches){scheduled=true;requestAnimationFrame(scrollPose)}},{passive:true});
 scrollPose();
}
var collector=document.querySelector("[data-edition-case] .edition-stage");
if(collector&&window.CSS&&CSS.supports("transform-style","preserve-3d")){
 caseWrap=document.createElement("div");caseWrap.className="vbs vbs-case-wrap";
 caseWrap.innerHTML='<div class="vbs-case"><div class="vbs-case-platform" aria-hidden="true"><div class="vbs-case-base"></div><div class="vbs-case-book"><small>LANGUAGE SERIES / 001</small>'+logo+'<strong>ENGLISH<b>3000</b></strong><small>COLLECTOR’S EDITION</small></div><div class="vbs-case-cert"><b>VION IDENTITY</b><span>No. — — — —</span><small>SPECIMEN / NOT ISSUED</small></div><div class="vbs-case-token">'+logo+'</div><div class="vbs-case-lid"><div class="vbs-case-lid-front">'+logo+'<span>COLLECTOR’S EDITION</span></div><div class="vbs-case-lid-inner"></div></div></div><span class="vbs-stage-label">GENESIS / COLLECTOR</span></div><div class="vbs-controls"><button class="vbs-control" type="button" data-vbs-case-toggle aria-expanded="false"></button></div><p class="vbs-caption"></p><p class="vbs-vault-note"></p><p class="vbs-vault-cta"><a class="vbs-control vbs-vault-link" href="/vault">VION VAULT →</a></p>';
 collector.replaceChildren(caseWrap);caseBox=caseWrap.querySelector(".vbs-case");var toggle=caseWrap.querySelector("[data-vbs-case-toggle]"),touched=false;
 function show(open){caseBox.classList.toggle("is-open",open);toggle.setAttribute("aria-expanded",String(open));refresh()}
 toggle.addEventListener("click",function(){touched=true;show(!caseBox.classList.contains("is-open"))});
 if("IntersectionObserver" in window&&!reduced.matches){var observer=new IntersectionObserver(function(entries){entries.forEach(function(e){if(e.isIntersecting){if(!touched)show(true);observer.unobserve(caseBox)}})},{threshold:.5});observer.observe(caseBox)}else show(true);
}
refresh();
document.addEventListener("change",function(e){if(e.target.matches(".lang-select,#languageSelect,.jo-shared-lang"))setTimeout(refresh,0)});
window.addEventListener("storage",refresh);
})();
