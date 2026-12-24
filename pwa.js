/* Wisdom & Words: lets phones install the website as an app (and the Play Store app use it). Registers sw.js,
   which only shows a "You're offline" page when there is no internet. */
(()=>{if(!("serviceWorker" in navigator)||location.protocol!=="https:")return;
 const base=location.pathname.replace(/[^/]*$/,"").replace(/\/listen\/$/,"/");
 window.addEventListener("load",()=>{navigator.serviceWorker.register(base+"sw.js",{scope:base}).catch(()=>{})});
})();
