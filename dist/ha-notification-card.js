/*! Lit, LitElement, lit-html and reactive-element
BSD 3-Clause License

Copyright (c) 2017 Google LLC. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/
/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const t=globalThis,e=t.ShadowRoot&&(void 0===t.ShadyCSS||t.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,i=Symbol(),s=new WeakMap;let n=class{constructor(t,e,s){if(this._$cssResult$=!0,s!==i)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o;const i=this.t;if(e&&void 0===t){const e=void 0!==i&&1===i.length;e&&(t=s.get(i)),void 0===t&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),e&&s.set(i,t))}return t}toString(){return this.cssText}};const r=(t,...e)=>{const s=1===t.length?t[0]:e.reduce((e,i,s)=>e+(t=>{if(!0===t._$cssResult$)return t.cssText;if("number"==typeof t)return t;throw Error("Value passed to 'css' function must be a 'css' function result: "+t+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+t[s+1],t[0]);return new n(s,t,i)},a=e?t=>t:t=>t instanceof CSSStyleSheet?(t=>{let e="";for(const i of t.cssRules)e+=i.cssText;return(t=>new n("string"==typeof t?t:t+"",void 0,i))(e)})(t):t,{is:o,defineProperty:l,getOwnPropertyDescriptor:c,getOwnPropertyNames:h,getOwnPropertySymbols:d,getPrototypeOf:p}=Object,u=globalThis,_=u.trustedTypes,g=_?_.emptyScript:"",f=u.reactiveElementPolyfillSupport,m=(t,e)=>t,y={toAttribute(t,e){switch(e){case Boolean:t=t?g:null;break;case Object:case Array:t=null==t?t:JSON.stringify(t)}return t},fromAttribute(t,e){let i=t;switch(e){case Boolean:i=null!==t;break;case Number:i=null===t?null:Number(t);break;case Object:case Array:try{i=JSON.parse(t)}catch(t){i=null}}return i}},b=(t,e)=>!o(t,e),v={attribute:!0,type:String,converter:y,reflect:!1,useDefault:!1,hasChanged:b};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */Symbol.metadata??=Symbol("metadata"),u.litPropertyMetadata??=new WeakMap;let $=class extends HTMLElement{static addInitializer(t){this._$Ei(),(this.l??=[]).push(t)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(t,e=v){if(e.state&&(e.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(t)&&((e=Object.create(e)).wrapped=!0),this.elementProperties.set(t,e),!e.noAccessor){const i=Symbol(),s=this.getPropertyDescriptor(t,i,e);void 0!==s&&l(this.prototype,t,s)}}static getPropertyDescriptor(t,e,i){const{get:s,set:n}=c(this.prototype,t)??{get(){return this[e]},set(t){this[e]=t}};return{get:s,set(e){const r=s?.call(this);n?.call(this,e),this.requestUpdate(t,r,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)??v}static _$Ei(){if(this.hasOwnProperty(m("elementProperties")))return;const t=p(this);t.finalize(),void 0!==t.l&&(this.l=[...t.l]),this.elementProperties=new Map(t.elementProperties)}static finalize(){if(this.hasOwnProperty(m("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(m("properties"))){const t=this.properties,e=[...h(t),...d(t)];for(const i of e)this.createProperty(i,t[i])}const t=this[Symbol.metadata];if(null!==t){const e=litPropertyMetadata.get(t);if(void 0!==e)for(const[t,i]of e)this.elementProperties.set(t,i)}this._$Eh=new Map;for(const[t,e]of this.elementProperties){const i=this._$Eu(t,e);void 0!==i&&this._$Eh.set(i,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(t){const e=[];if(Array.isArray(t)){const i=new Set(t.flat(1/0).reverse());for(const t of i)e.unshift(a(t))}else void 0!==t&&e.push(a(t));return e}static _$Eu(t,e){const i=e.attribute;return!1===i?void 0:"string"==typeof i?i:"string"==typeof t?t.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(t=>t(this))}addController(t){(this._$EO??=new Set).add(t),void 0!==this.renderRoot&&this.isConnected&&t.hostConnected?.()}removeController(t){this._$EO?.delete(t)}_$E_(){const t=new Map,e=this.constructor.elementProperties;for(const i of e.keys())this.hasOwnProperty(i)&&(t.set(i,this[i]),delete this[i]);t.size>0&&(this._$Ep=t)}createRenderRoot(){const i=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return((i,s)=>{if(e)i.adoptedStyleSheets=s.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(const e of s){const s=document.createElement("style"),n=t.litNonce;void 0!==n&&s.setAttribute("nonce",n),s.textContent=e.cssText,i.appendChild(s)}})(i,this.constructor.elementStyles),i}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(t=>t.hostConnected?.())}enableUpdating(t){}disconnectedCallback(){this._$EO?.forEach(t=>t.hostDisconnected?.())}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$ET(t,e){const i=this.constructor.elementProperties.get(t),s=this.constructor._$Eu(t,i);if(void 0!==s&&!0===i.reflect){const n=(void 0!==i.converter?.toAttribute?i.converter:y).toAttribute(e,i.type);this._$Em=t,null==n?this.removeAttribute(s):this.setAttribute(s,n),this._$Em=null}}_$AK(t,e){const i=this.constructor,s=i._$Eh.get(t);if(void 0!==s&&this._$Em!==s){const t=i.getPropertyOptions(s),n="function"==typeof t.converter?{fromAttribute:t.converter}:void 0!==t.converter?.fromAttribute?t.converter:y;this._$Em=s;const r=n.fromAttribute(e,t.type);this[s]=r??this._$Ej?.get(s)??r,this._$Em=null}}requestUpdate(t,e,i,s=!1,n){if(void 0!==t){const r=this.constructor;if(!1===s&&(n=this[t]),i??=r.getPropertyOptions(t),!((i.hasChanged??b)(n,e)||i.useDefault&&i.reflect&&n===this._$Ej?.get(t)&&!this.hasAttribute(r._$Eu(t,i))))return;this.C(t,e,i)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(t,e,{useDefault:i,reflect:s,wrapped:n},r){i&&!(this._$Ej??=new Map).has(t)&&(this._$Ej.set(t,r??e??this[t]),!0!==n||void 0!==r)||(this._$AL.has(t)||(this.hasUpdated||i||(e=void 0),this._$AL.set(t,e)),!0===s&&this._$Em!==t&&(this._$Eq??=new Set).add(t))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}const t=this.scheduleUpdate();return null!=t&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(const[t,e]of this._$Ep)this[t]=e;this._$Ep=void 0}const t=this.constructor.elementProperties;if(t.size>0)for(const[e,i]of t){const{wrapped:t}=i,s=this[e];!0!==t||this._$AL.has(e)||void 0===s||this.C(e,void 0,i,s)}}let t=!1;const e=this._$AL;try{t=this.shouldUpdate(e),t?(this.willUpdate(e),this._$EO?.forEach(t=>t.hostUpdate?.()),this.update(e)):this._$EM()}catch(e){throw t=!1,this._$EM(),e}t&&this._$AE(e)}willUpdate(t){}_$AE(t){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(t){return!0}update(t){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(t){}firstUpdated(t){}};$.elementStyles=[],$.shadowRootOptions={mode:"open"},$[m("elementProperties")]=new Map,$[m("finalized")]=new Map,f?.({ReactiveElement:$}),(u.reactiveElementVersions??=[]).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const x=globalThis,w=t=>t,A=x.trustedTypes,k=A?A.createPolicy("lit-html",{createHTML:t=>t}):void 0,S="$lit$",E=`lit$${Math.random().toFixed(9).slice(2)}$`,C="?"+E,T=`<${C}>`,N=document,M=()=>N.createComment(""),P=t=>null===t||"object"!=typeof t&&"function"!=typeof t,O=Array.isArray,D="[ \t\n\f\r]",U=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,z=/-->/g,I=/>/g,R=RegExp(`>|${D}(?:([^\\s"'>=/]+)(${D}*=${D}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`,"g"),H=/'/g,j=/"/g,F=/^(?:script|style|textarea|title)$/i,B=(t=>(e,...i)=>({_$litType$:t,strings:e,values:i}))(1),L=Symbol.for("lit-noChange"),W=Symbol.for("lit-nothing"),X=new WeakMap,V=N.createTreeWalker(N,129);function q(t,e){if(!O(t)||!t.hasOwnProperty("raw"))throw Error("invalid template strings array");return void 0!==k?k.createHTML(e):e}const J=(t,e)=>{const i=t.length-1,s=[];let n,r=2===e?"<svg>":3===e?"<math>":"",a=U;for(let e=0;e<i;e++){const i=t[e];let o,l,c=-1,h=0;for(;h<i.length&&(a.lastIndex=h,l=a.exec(i),null!==l);)h=a.lastIndex,a===U?"!--"===l[1]?a=z:void 0!==l[1]?a=I:void 0!==l[2]?(F.test(l[2])&&(n=RegExp("</"+l[2],"g")),a=R):void 0!==l[3]&&(a=R):a===R?">"===l[0]?(a=n??U,c=-1):void 0===l[1]?c=-2:(c=a.lastIndex-l[2].length,o=l[1],a=void 0===l[3]?R:'"'===l[3]?j:H):a===j||a===H?a=R:a===z||a===I?a=U:(a=R,n=void 0);const d=a===R&&t[e+1].startsWith("/>")?" ":"";r+=a===U?i+T:c>=0?(s.push(o),i.slice(0,c)+S+i.slice(c)+E+d):i+E+(-2===c?e:d)}return[q(t,r+(t[i]||"<?>")+(2===e?"</svg>":3===e?"</math>":"")),s]};class Y{constructor({strings:t,_$litType$:e},i){let s;this.parts=[];let n=0,r=0;const a=t.length-1,o=this.parts,[l,c]=J(t,e);if(this.el=Y.createElement(l,i),V.currentNode=this.el.content,2===e||3===e){const t=this.el.content.firstChild;t.replaceWith(...t.childNodes)}for(;null!==(s=V.nextNode())&&o.length<a;){if(1===s.nodeType){if(s.hasAttributes())for(const t of s.getAttributeNames())if(t.endsWith(S)){const e=c[r++],i=s.getAttribute(t).split(E),a=/([.?@])?(.*)/.exec(e);o.push({type:1,index:n,name:a[2],strings:i,ctor:"."===a[1]?tt:"?"===a[1]?et:"@"===a[1]?it:Q}),s.removeAttribute(t)}else t.startsWith(E)&&(o.push({type:6,index:n}),s.removeAttribute(t));if(F.test(s.tagName)){const t=s.textContent.split(E),e=t.length-1;if(e>0){s.textContent=A?A.emptyScript:"";for(let i=0;i<e;i++)s.append(t[i],M()),V.nextNode(),o.push({type:2,index:++n});s.append(t[e],M())}}}else if(8===s.nodeType)if(s.data===C)o.push({type:2,index:n});else{let t=-1;for(;-1!==(t=s.data.indexOf(E,t+1));)o.push({type:7,index:n}),t+=E.length-1}n++}}static createElement(t,e){const i=N.createElement("template");return i.innerHTML=t,i}}function K(t,e,i=t,s){if(e===L)return e;let n=void 0!==s?i._$Co?.[s]:i._$Cl;const r=P(e)?void 0:e._$litDirective$;return n?.constructor!==r&&(n?._$AO?.(!1),void 0===r?n=void 0:(n=new r(t),n._$AT(t,i,s)),void 0!==s?(i._$Co??=[])[s]=n:i._$Cl=n),void 0!==n&&(e=K(t,n._$AS(t,e.values),n,s)),e}class G{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){const{el:{content:e},parts:i}=this._$AD,s=(t?.creationScope??N).importNode(e,!0);V.currentNode=s;let n=V.nextNode(),r=0,a=0,o=i[0];for(;void 0!==o;){if(r===o.index){let e;2===o.type?e=new Z(n,n.nextSibling,this,t):1===o.type?e=new o.ctor(n,o.name,o.strings,this,t):6===o.type&&(e=new st(n,this,t)),this._$AV.push(e),o=i[++a]}r!==o?.index&&(n=V.nextNode(),r++)}return V.currentNode=N,s}p(t){let e=0;for(const i of this._$AV)void 0!==i&&(void 0!==i.strings?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}}class Z{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(t,e,i,s){this.type=2,this._$AH=W,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=s,this._$Cv=s?.isConnected??!0}get parentNode(){let t=this._$AA.parentNode;const e=this._$AM;return void 0!==e&&11===t?.nodeType&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=K(this,t,e),P(t)?t===W||null==t||""===t?(this._$AH!==W&&this._$AR(),this._$AH=W):t!==this._$AH&&t!==L&&this._(t):void 0!==t._$litType$?this.$(t):void 0!==t.nodeType?this.T(t):(t=>O(t)||"function"==typeof t?.[Symbol.iterator])(t)?this.k(t):this._(t)}O(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}T(t){this._$AH!==t&&(this._$AR(),this._$AH=this.O(t))}_(t){this._$AH!==W&&P(this._$AH)?this._$AA.nextSibling.data=t:this.T(N.createTextNode(t)),this._$AH=t}$(t){const{values:e,_$litType$:i}=t,s="number"==typeof i?this._$AC(t):(void 0===i.el&&(i.el=Y.createElement(q(i.h,i.h[0]),this.options)),i);if(this._$AH?._$AD===s)this._$AH.p(e);else{const t=new G(s,this),i=t.u(this.options);t.p(e),this.T(i),this._$AH=t}}_$AC(t){let e=X.get(t.strings);return void 0===e&&X.set(t.strings,e=new Y(t)),e}k(t){O(this._$AH)||(this._$AH=[],this._$AR());const e=this._$AH;let i,s=0;for(const n of t)s===e.length?e.push(i=new Z(this.O(M()),this.O(M()),this,this.options)):i=e[s],i._$AI(n),s++;s<e.length&&(this._$AR(i&&i._$AB.nextSibling,s),e.length=s)}_$AR(t=this._$AA.nextSibling,e){for(this._$AP?.(!1,!0,e);t!==this._$AB;){const e=w(t).nextSibling;w(t).remove(),t=e}}setConnected(t){void 0===this._$AM&&(this._$Cv=t,this._$AP?.(t))}}class Q{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(t,e,i,s,n){this.type=1,this._$AH=W,this._$AN=void 0,this.element=t,this.name=e,this._$AM=s,this.options=n,i.length>2||""!==i[0]||""!==i[1]?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=W}_$AI(t,e=this,i,s){const n=this.strings;let r=!1;if(void 0===n)t=K(this,t,e,0),r=!P(t)||t!==this._$AH&&t!==L,r&&(this._$AH=t);else{const s=t;let a,o;for(t=n[0],a=0;a<n.length-1;a++)o=K(this,s[i+a],e,a),o===L&&(o=this._$AH[a]),r||=!P(o)||o!==this._$AH[a],o===W?t=W:t!==W&&(t+=(o??"")+n[a+1]),this._$AH[a]=o}r&&!s&&this.j(t)}j(t){t===W?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,t??"")}}class tt extends Q{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===W?void 0:t}}class et extends Q{constructor(){super(...arguments),this.type=4}j(t){this.element.toggleAttribute(this.name,!!t&&t!==W)}}class it extends Q{constructor(t,e,i,s,n){super(t,e,i,s,n),this.type=5}_$AI(t,e=this){if((t=K(this,t,e,0)??W)===L)return;const i=this._$AH,s=t===W&&i!==W||t.capture!==i.capture||t.once!==i.once||t.passive!==i.passive,n=t!==W&&(i===W||s);s&&this.element.removeEventListener(this.name,this,i),n&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){"function"==typeof this._$AH?this._$AH.call(this.options?.host??this.element,t):this._$AH.handleEvent(t)}}class st{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){K(this,t)}}const nt={I:Z},rt=x.litHtmlPolyfillSupport;rt?.(Y,Z),(x.litHtmlVersions??=[]).push("3.3.3");const at=globalThis;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */let ot=class extends ${constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){const t=super.createRenderRoot();return this.renderOptions.renderBefore??=t.firstChild,t}update(t){const e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=((t,e,i)=>{const s=i?.renderBefore??e;let n=s._$litPart$;if(void 0===n){const t=i?.renderBefore??null;s._$litPart$=n=new Z(e.insertBefore(M(),t),t,void 0,i??{})}return n._$AI(t),n})(e,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return L}};ot._$litElement$=!0,ot.finalized=!0,at.litElementHydrateSupport?.({LitElement:ot});const lt=at.litElementPolyfillSupport;lt?.({LitElement:ot}),(at.litElementVersions??=[]).push("4.2.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const ct=2;let ht=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,e,i){this._$Ct=t,this._$AM=e,this._$Ci=i}_$AS(t,e){return this.update(t,e)}update(t,e){return this.render(...e)}};
/**
 * @license
 * Copyright 2020 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const{I:dt}=nt,pt=t=>t,ut=()=>document.createComment(""),_t=(t,e,i)=>{const s=t._$AA.parentNode,n=void 0===e?t._$AB:e._$AA;if(void 0===i){const e=s.insertBefore(ut(),n),r=s.insertBefore(ut(),n);i=new dt(e,r,t,t.options)}else{const e=i._$AB.nextSibling,r=i._$AM,a=r!==t;if(a){let e;i._$AQ?.(t),i._$AM=t,void 0!==i._$AP&&(e=t._$AU)!==r._$AU&&i._$AP(e)}if(e!==n||a){let t=i._$AA;for(;t!==e;){const e=pt(t).nextSibling;pt(s).insertBefore(t,n),t=e}}}return i},gt=(t,e,i=t)=>(t._$AI(e,i),t),ft={},mt=(t,e=ft)=>t._$AH=e,yt=t=>{t._$AR(),t._$AA.remove()},bt=(t,e,i)=>{const s=new Map;for(let n=e;n<=i;n++)s.set(t[n],n);return s},vt=(t=>(...e)=>({_$litDirective$:t,values:e}))(class extends ht{constructor(t){if(super(t),t.type!==ct)throw Error("repeat() can only be used in text expressions")}dt(t,e,i){let s;void 0===i?i=e:void 0!==e&&(s=e);const n=[],r=[];let a=0;for(const e of t)n[a]=s?s(e,a):a,r[a]=i(e,a),a++;return{values:r,keys:n}}render(t,e,i){return this.dt(t,e,i).values}update(t,[e,i,s]){const n=(t=>t._$AH)(t),{values:r,keys:a}=this.dt(e,i,s);if(!Array.isArray(n))return this.ut=a,r;const o=this.ut??=[],l=[];let c,h,d=0,p=n.length-1,u=0,_=r.length-1;for(;d<=p&&u<=_;)if(null===n[d])d++;else if(null===n[p])p--;else if(o[d]===a[u])l[u]=gt(n[d],r[u]),d++,u++;else if(o[p]===a[_])l[_]=gt(n[p],r[_]),p--,_--;else if(o[d]===a[_])l[_]=gt(n[d],r[_]),_t(t,l[_+1],n[d]),d++,_--;else if(o[p]===a[u])l[u]=gt(n[p],r[u]),_t(t,n[d],n[p]),p--,u++;else if(void 0===c&&(c=bt(a,u,_),h=bt(o,d,p)),c.has(o[d]))if(c.has(o[p])){const e=h.get(a[u]),i=void 0!==e?n[e]:null;if(null===i){const e=_t(t,n[d]);gt(e,r[u]),l[u]=e}else l[u]=gt(i,r[u]),_t(t,n[d],i),n[e]=null;u++}else yt(n[p]),p--;else yt(n[d]),d++;for(;u<=_;){const e=_t(t,l[_+1]);gt(e,r[u]),l[u++]=e}for(;d<=p;){const t=n[d++];null!==t&&yt(t)}return this.ut=a,mt(t,l),L}});
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */function $t(t){const e=function(t){if(null==t||""===t||!1===t)return 0;if("number"==typeof t)return t>0?1e3*t:0;const e=String(t).trim().toLowerCase();if(!e)return 0;const i=e.match(/^(\d+):(\d+)(?::(\d+))?$/);if(i)return void 0!==i[3]?1e3*(3600*Number(i[1])+60*Number(i[2])+Number(i[3])):1e3*(60*Number(i[1])+Number(i[2]));const s=e.match(/^(\d+(?:\.\d+)?)\s*(s|m|h|d|w)$/);if(s){const t=parseFloat(s[1]);switch(s[2]){case"s":return 1e3*t;case"m":return 60*t*1e3;case"h":return 3600*t*1e3;case"d":return 86400*t*1e3;case"w":return 604800*t*1e3}}const n=Number(e);return!isNaN(n)&&n>0?1e3*n:0}(t);return Number.isFinite(e)&&e<=Number.MAX_SAFE_INTEGER?e:0}function xt(t,e){switch(t.trigger){case"any":return!0;case"state":return e===t.state;case"on":return"on"===e;case"off":return"off"===e;case"unavailable":return"unavailable"===e||"unknown"===e;case"above":case"below":{if(null==t.threshold||null==e||!String(e).trim())return!1;const i=Number(e);return Number.isFinite(i)&&("above"===t.trigger?i>t.threshold:i<t.threshold)}default:return!1}}function wt(t){const e=t&&t.last_changed;if(!e)return 0;const i=new Date(e).getTime();return isNaN(i)?0:i}function At(t,e,i){return!(!t||"object"!=typeof t)&&(t.state===e&&t.lastChanged===i)}function kt(t,e,i){return"any"===t.trigger?e!==i:xt(t,e)&&!xt(t,i)}function St(t,e){const i=Number(t);return Number.isSafeInteger(i)&&i>0?i:e}const Et="ha-notification-card";class Ct{constructor(t){this._key=`${Et}-${t}`,this._syncName=`${Et}-sync-${t}`,this._fallback=new Map,this._channel=null,this._onRemoteChange=null}connect(t){if(this._onRemoteChange=t,!this._channel&&"undefined"!=typeof BroadcastChannel)try{this._channel=new BroadcastChannel(this._syncName),this._channel.onmessage=({data:t})=>{if(Array.isArray(t))for(const e of t)this._fallback.delete(e);this._onRemoteChange&&this._onRemoteChange()}}catch{this._channel=null}}disconnect(){if(this._onRemoteChange=null,this._channel){try{this._channel.close()}catch{}this._channel=null}}update(t){let e=!1;const i=()=>{e=!0,this._batch=!0;try{t()}finally{this._batch=!1,this._dirty?.size&&this._announce()}},s=t=>{if(e)throw t;return i()};try{const t=globalThis.navigator?.locks;if(t?.request)return t.request(this._syncName,i).catch(s)}catch(t){return s(t)}i()}_announce(){const t=[...this._dirty];this._dirty.clear();try{this._channel?.postMessage(t)}catch{}}_read(t){if(this._fallback.has(t))return JSON.parse(this._fallback.get(t));try{return JSON.parse(localStorage.getItem(this._key+t))}catch{return null}}_map(t){const e=this._read(t);return e&&"object"==typeof e&&!Array.isArray(e)?e:{}}_write(t,e){try{localStorage.setItem(this._key+t,JSON.stringify(e))}catch{return this._fallback.set(t,JSON.stringify(e)),!1}return this._fallback.delete(t),(this._dirty??=new Set).add(t),this._batch||this._announce(),!0}load(){const t=this._read("");return Array.isArray(t)?t.filter(t=>"string"==typeof t?.id):[]}save(t,e={}){if(!this._write("",t)&&t.length>1){const i=t.filter(t=>!e[t.id]);if(i.length<t.length&&this._write("",i))return i;this._fallback.set("",JSON.stringify(t))}return t}loadDismissed(){return this._map("-dismissed")}saveDismissed(t){this._write("-dismissed",t)}loadMuted(){return this._map("-muted")}saveMuted(t){this._write("-muted",t)}loadAcked(){return this._map("-acked")}saveAcked(t){this._write("-acked",t)}}const Tt=t=>["above","below","unavailable"].includes(t?.trigger),Nt=["critical","error","warning","info","success"],Mt=[{value:"state",label:"Specific state"},{value:"on",label:"Turns on"},{value:"off",label:"Turns off"},{value:"any",label:"Any change"},{value:"above",label:"Above threshold"},{value:"below",label:"Below threshold"},{value:"unavailable",label:"Unavailable / Unknown"}],Pt=[{value:"info",label:"Info"},{value:"success",label:"Success"},{value:"warning",label:"Warning"},{value:"error",label:"Error"},{value:"critical",label:"Critical"}];customElements.define("notification-card",class extends ot{static get properties(){return{hass:{type:Object},_config:{type:Object,state:!0},_notifications:{type:Array,state:!0},_expanded:{type:Boolean,state:!0},_expandedId:{type:String,state:!0},_dismissed:{type:Object,state:!0},_muted:{type:Object,state:!0}}}constructor(){super(),this._notifications=[],this._expanded=!1,this._expandedId=null,this._previousStates=new Map,this._watchers=new Map,this._dismissed={},this._muted={},this._acked={},this._animations=new Map,this._swipeState={},this._ignoreNextClick=!1,this._store=null,this._expiryTimer=null,this._longPressTimer=null,this._longPressFired=!1,this._pendingForTimers=new Map,this._reconcile=!0}setConfig(t){if(!t.entities||!Array.isArray(t.entities))throw new Error("You need to define entities");const e=new Map,i=t.card_id||"default",s=i!==this._config?.card_id;this._config={title:t.title||"Notifications",card_id:i,visible_count:St(t.visible_count,4),expiry_minutes:t.expiry_minutes??0,hide_when_empty:t.hide_when_empty??!1,show_empty:t.show_empty??!0,empty_text:t.empty_text||"No notifications",show_header:t.show_header??!0,show_badge:t.show_badge??!0,show_clear_all:t.show_clear_all??!0,show_timestamp:t.show_timestamp??!0,sort_by:t.sort_by||"newest",group_repeated:t.group_repeated??!0,vibrate:t.vibrate??!1,max_stored:St(t.max_stored,100),entities:t.entities.map(i=>{let s=String(i.threshold??"").trim()?Number(i.threshold):null;null==s||Number.isFinite(s)||(console.warn(`notification-card: entity "${i.entity}" has a non-numeric threshold "${i.threshold}" — above/below triggers will never fire.`),s=null);const n=i.trigger||"any",r={entity:i.entity,name:i.name||null,trigger:n,state:null==i.state?null:String(i.state),threshold:s,severity:i.severity||"info",message:i.message||null,icon:i.icon||null,expiry_minutes:i.expiry_minutes??null,keep_on_change:i.keep_on_change??t.keep_on_change??!0,_forMs:"any"===n?0:$t(i.for),enabled:i.enabled??!0};return r.key=function(t,e){const i="state"===t.trigger?t.state:["above","below"].includes(t.trigger)?t.threshold:null,s=JSON.stringify([t.entity,t.trigger,i,t._forMs,t.severity]),n=e.get(s)||0;return e.set(s,n+1),s+":"+n}(r,e),r})},this._watchers=new Map(this._config.entities.filter(t=>t.enabled&&t.entity).map(t=>[t.key,t]));for(const t of this._previousStates.keys())!s&&this._watchers.has(t)||(this._previousStates.delete(t),this._cancelTimer(t));this._reconcile=!0,s&&(this._cancelTouch(),this._cancelAnimations(),this._expandedId=null,this._expanded=!1,this._store?.disconnect(),this._store=new Ct(i),this.isConnected&&(this._store.connect(()=>this._withStore()),this._reloadFromStore()))}getCardSize(){const t=this._notifications.reduce((t,e)=>this._dismissed[e.id]?t:t+1,0),e=Math.min(t,this._config?.visible_count??4);return Math.max(1,e+1)}static getConfigElement(){return document.createElement("notification-card-editor")}static getStubConfig(){return{title:"Notifications",visible_count:4,expiry_minutes:0,entities:[{entity:"",trigger:"any",severity:"info",message:"{name} changed to {state}"}]}}connectedCallback(){super.connectedCallback(),this._reconcile=!0,this._reloadFromStore(),this._startExpiryTimer(),this._store?.connect(()=>this._withStore())}disconnectedCallback(){super.disconnectedCallback(),this._stopExpiryTimer();for(const t of this._pendingForTimers.keys())this._cancelTimer(t);this._previousStates.clear(),this._cancelTouch(),this._cancelAnimations(),clearTimeout(this._clickTimer),this._store?.disconnect()}_reloadFromStore(){this._store&&(this._notifications=this._store.load(),this._dismissed=this._store.loadDismissed(),this._legacyDismissals=Object.keys(this._dismissed).length>0,this._muted=this._store.loadMuted(),this._acked=this._store.loadAcked(),!this._expandedId||!this._dismissed[this._expandedId]&&this._notifications.some(t=>t.id===this._expandedId)||(this._expandedId=null))}_withStore(t){const e=this._store;return e.update(()=>{this._store===e&&this.isConnected&&(this._reloadFromStore(),t?.())})}shouldUpdate(t){if(!this._config)return!1;for(const e of t.keys())if("hass"!==e)return!0;const e=t.get("hass");if(!e||!this.hass)return!0;for(const t of this._watchers.values())if(e.states[t.entity]!==this.hass.states[t.entity])return!0;return!1}willUpdate(t){this.isConnected&&this.hass&&(this._reconcile||t.has("hass"))&&this._evaluateEntities()}getGridOptions(){return{columns:12,min_columns:6,min_rows:1}}_evaluateEntities(){const t=[],e=new Set,i=this._reconcile;this._reconcile=!1;for(const s of this._watchers.values()){const{entity:n,key:r}=s,a=this.hass.states[n],o=this._previousStates.get(r);if(!a){this._cancelTimer(r),this._previousStates.delete(r);continue}const l=a.state;if(this._previousStates.set(r,l),!i&&l===o)continue;if(!xt(s,l)){this._cancelTimer(r),(!s.keep_on_change||Tt(s)&&(i||this._acked[r]||xt(s,o)))&&e.add(r);continue}const c=void 0===o;if(c&&"any"===s.trigger)continue;if(!c&&!kt(s,l,o))continue;const h=wt(a),d=c&&h?Math.max(0,Date.now()-h):0,p=s._forMs-d;p>0?this._scheduleTimer(r,o,Date.now()+p,h):t.push({cfg:s,obj:a,prev:o,first:c})}(t.length||e.size||i)&&this._applyChanges(t,e)}_cancelTimer(t){clearTimeout(this._pendingForTimers.get(t)),this._pendingForTimers.delete(t)}_scheduleTimer(t,e,i,s){const n=Math.min(2147483647,Math.max(1,i-Date.now())),r=setTimeout(()=>{this._pendingForTimers.delete(t);const n=this._watchers.get(t);if(!n||!this.isConnected)return;if(Date.now()<i)return void this._scheduleTimer(t,e,i,s);const r=this.hass?.states[n.entity];r&&xt(n,r.state)&&this._applyChanges([{cfg:n,obj:r,prev:e,first:void 0===e,delayed:!0,crossing:s}])},n);this._pendingForTimers.set(t,r)}_migrateRows(){let t=!1;for(const e of this._notifications){if(e.rule)continue;const i=[...this._watchers.values()].filter(t=>t.entity===e.entity&&t.severity===e.severity&&xt(t,e.state));if(1===i.length){e.rule=i[0].key;const s=this.hass?.states[e.entity];s?.state===e.state&&(!e.timestamp||wt(s)<=e.timestamp)&&(e.lastChanged=wt(s)),t=!0}}return t}_applyChanges(t,e=new Set){this._withStore(()=>{let i=this._migrateRows(),s=!1;const n=this._notifications.filter(t=>!this._dismissed[t.id]&&(this._expired(t)||e.has(t.rule)&&!1===this._watchers.get(t.rule)?.keep_on_change));let r=this._acknowledge(n);for(const t of e)Tt(this._watchers.get(t))&&this._acked[t]&&(delete this._acked[t],r=!0);r&&this._store.saveAcked(this._acked),Object.keys(this._dismissed).length&&(this._notifications=this._notifications.filter(t=>!this._dismissed[t.id]),i=!0);const a=new Map(this._notifications.map(t=>[t.rule,t])),o=new Set;for(const{cfg:e,obj:n,prev:r,first:l,delayed:c,crossing:h}of t){const t=this._watchers.get(e.key);if(!t||this._isMuted(t.entity))continue;const d=wt(n),p=h||d,u=this._acked[t.key];if(l&&Tt(t)&&u?.inBand)continue;if(p&&u?.crossing===p)continue;if((l||d)&&At(u,n.state,d))continue;if(l&&!u&&At(this._acked[t.entity],n.state,d)&&1===this._config.entities.filter(e=>e.entity===t.entity).length)continue;const _=a.get(t.key);if(_){if(p&&(_.crossing||_.lastChanged)===p)continue;if(l&&(!_.lastChanged||!d||Tt(t)))continue}const g=this._buildNotification(t,n,n.state,r??"unknown");h&&(g.crossing=h),_&&this._config.group_repeated&&(this._expandedId===_.id&&(this._expandedId=g.id),g.count=(_.count||1)+1,o.add(_)),this._notifications.push(g),i=!0,s||=!l||c}o.size&&(this._notifications=this._notifications.filter(t=>!o.has(t))),(i||this._notifications.length>this._config.max_stored)&&(this._notifications=this._store.save(this._notifications.slice(-this._config.max_stored))),this._clearDismissals();const l=Object.keys(this._muted).filter(t=>!this._isMuted(t));if(l.length){for(const t of l)delete this._muted[t];this._store.saveMuted(this._muted)}s&&this._buzz()})}_resolveExpiry(t){const e=t.expiry_minutes;return null!=e&&e>0?e:this._config.expiry_minutes}_buildNotification(t,e,i,s){const n=t.name||e.attributes?.friendly_name||t.entity,r=t.message?(a=t.message,o={name:n,state:i,previous:s,entity:t.entity},a?a.replace(/\{(\w+)\}/g,(t,e)=>Object.hasOwn(o,e)&&void 0!==o[e]?o[e]:`{${e}}`):""):`${n}: ${i}`;var a,o;return{id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),rule:t.key,lastChanged:wt(e),entity:t.entity,severity:t.severity,message:r,state:i,previous:s,timestamp:Date.now(),icon:t.icon||e.attributes?.icon||null,expiry_minutes:this._resolveExpiry(t),count:1}}_buzz(){this._config.vibrate&&navigator.vibrate&&navigator.vibrate(100)}_isMuted(t){const e=this._muted[t];return null!=e&&e>Date.now()}_startExpiryTimer(){this._stopExpiryTimer(),this._expiryTimer=setInterval(()=>this._purgeExpired(),3e4)}_stopExpiryTimer(){clearInterval(this._expiryTimer),this._expiryTimer=null}_expired(t){return t.expiry_minutes>0&&Date.now()-t.timestamp>=6e4*t.expiry_minutes}_purgeExpired(){if(!this._store)return;const t=this._notifications.filter(t=>!this._dismissed[t.id]);t.some(t=>this._expired(t))?this._withStore(()=>this._markDismissed(this._notifications.filter(t=>this._expired(t)))):t.length&&(this._config.show_timestamp||this._expandedId)&&this.requestUpdate()}_activeNotifications(){let t=this._notifications.filter(t=>!this._dismissed[t.id]);switch(this._config?.sort_by){case"oldest":t.sort((t,e)=>t.timestamp-e.timestamp);break;case"severity":t.sort((t,e)=>Nt.indexOf(t.severity)-Nt.indexOf(e.severity));break;default:t.sort((t,e)=>e.timestamp-t.timestamp)}return t}_dismiss(t){this._withStore(()=>this._markDismissed(this._notifications.filter(e=>e.id===t)))}_dismissAll(){this._withStore(()=>this._markDismissed(this._notifications)),this._expanded=!1,this._expandedId=null}_markDismissed(t){if(this._legacyDismissals&&this._migrateRows(),!this._acknowledge(t))return;const e=this._notifications.filter(t=>!this._dismissed[t.id]);this._notifications=this._store.save(e),this._store.saveAcked(this._acked),this._clearDismissals()}_clearDismissals(){this._legacyDismissals&&this._store.saveDismissed({}),this._legacyDismissals=!1,this._dismissed={}}_acknowledge(t){if(this._legacyDismissals){const e=this._notifications.filter(t=>this._dismissed[t.id]);t=new Set([...e,...t])}let e=!1;for(const i of t){const t=this._dismissed[i.id];if(this._dismissed[i.id]=!0,this._expandedId===i.id&&(this._expandedId=null),e=!0,!i.rule||(this._acked[i.rule]?.lastChanged||0)>(i.lastChanged||0))continue;const s=this._watchers.get(i.rule),n=this.hass?.states[i.entity]?.state;this._acked[i.rule]={state:i.state,lastChanged:i.lastChanged||0,crossing:i.crossing,inBand:Tt(s)&&xt(s,n)&&(Boolean(t)||!this._pendingForTimers.has(i.rule))}}return e}_muteEntity(t,e=60){this._withStore(()=>{this._muted[t]=Date.now()+6e4*e,this._store.saveMuted(this._muted)})}_unmuteEntity(t){this._withStore(()=>{delete this._muted[t],this._store.saveMuted(this._muted)})}_toggleExpand(){this._expanded=!this._expanded}_toggleDetail(t){this._expandedId=this._expandedId===t?null:t}_onRowActivate(t,e){this._ignoreNextClick!==t||0===e.detail?this._toggleDetail(t):this._ignoreNextClick=!1}_cancelTouch(){clearTimeout(this._longPressTimer);const t=this._swipeState.row;t&&(t.style.transform="",t.style.opacity=""),this._swipeState={},this._longPressFired=!1,this._ignoreNextClick=!1}_suppressNextClick(t){this._ignoreNextClick=t,clearTimeout(this._clickTimer),this._clickTimer=setTimeout(()=>{this._ignoreNextClick=!1},400)}_cancelAnimations(){for(const[t,e]of this._animations)clearTimeout(e),t.style.transform=t.style.opacity=t.style.transition="";this._animations.clear()}_finishSwipe(t,e){t.style.transition="transform 0.2s ease, opacity 0.2s ease",this._animations.set(t,setTimeout(()=>{this._animations.delete(t),t.style.transition="",e&&this._dismiss(e)},200))}_onTouchStart(t,e){if(this._cancelTouch(),this._animations.has(t.currentTarget))return;if(1!==t.touches.length||t.target.closest(".notif-dismiss, .detail-btn"))return;const i=t.touches[0];this._swipeState={id:e,row:t.currentTarget,startX:i.clientX,startY:i.clientY,currentX:0,swiping:!1},this._longPressFired=!1,this._longPressTimer=setTimeout(()=>{this._longPressFired=!0,this._toggleDetail(e),this._swipeState={}},500)}_onTouchMove(t,e){if(!this._swipeState.id||this._swipeState.id!==e)return;if(1!==t.touches.length)return this._cancelTouch();const i=t.touches[0],s=i.clientX-this._swipeState.startX,n=i.clientY-this._swipeState.startY;if((Math.abs(s)>10||Math.abs(n)>10)&&clearTimeout(this._longPressTimer),!this._swipeState.swiping&&Math.abs(n)>10&&Math.abs(n)>=Math.abs(s))return this._cancelTouch();if(Math.abs(s)>10&&Math.abs(s)>Math.abs(n)&&(this._swipeState.swiping=!0),this._swipeState.swiping){t.cancelable&&t.preventDefault(),this._swipeState.currentX=s;const e=this._swipeState.row;if(e){const t=Math.max(0,1-Math.abs(s)/200);e.style.transform=`translateX(${s}px)`,e.style.opacity=t}}}_onTouchEnd(t,e){if(clearTimeout(this._longPressTimer),this._longPressFired&&this._suppressNextClick(e),!this._swipeState.id||this._swipeState.id!==e)return;const i=this._swipeState.swiping,s=this._swipeState.row;if(Math.abs(this._swipeState.currentX)>80)if(this._suppressNextClick(e),s){const t=this._swipeState.currentX>0?1:-1;s.style.transform=`translateX(${400*t}px)`,s.style.opacity="0",this._finishSwipe(s,e)}else this._dismiss(e);else s&&(i&&this._suppressNextClick(e),s.style.transform="",s.style.opacity="",i&&this._finishSwipe(s));this._swipeState={}}_setHidden(t){this.toggleAttribute("data-empty",t)}render(){if(!this._config)return B``;const t=this._activeNotifications();if(0===t.length&&this._config.hide_when_empty)return this._setHidden(!0),B``;this._setHidden(!1);const e=this._expanded?t:t.slice(0,this._config.visible_count),i=t.length>this._config.visible_count,s=t.length-this._config.visible_count;return B`
      <ha-card>
        ${this._config.show_header?B`
              <div class="card-header">
                <div class="header-left">
                  <span class="title">${this._config.title}</span>
                  ${this._config.show_badge&&t.length>0?B`<span class="badge">${t.length}</span>`:W}
                </div>
                <div class="header-right">
                  ${this._config.show_clear_all&&t.length>0?B`
                        <button type="button"
                          class="clear-all"
                          @click=${this._dismissAll}
                          title="Clear all"
                        >
                          Clear all
                        </button>
                      `:W}
                </div>
              </div>
            `:W}

        <div class="card-content" aria-live="polite" aria-relevant="additions">
          ${0===t.length&&this._config.show_empty?B`
                <div class="empty">
                  <ha-icon icon="mdi:bell-check-outline"></ha-icon>
                  <span>${this._config.empty_text}</span>
                </div>
              `:W}
          ${vt(e,t=>t.id,t=>this._renderNotification(t))}
          ${i&&!this._expanded?B`
                <button type="button" class="show-more" @click=${this._toggleExpand}>
                  Show ${s} more
                </button>
              `:W}
          ${this._expanded&&i?B`
                <button type="button" class="show-more" @click=${this._toggleExpand}>
                  Show less
                </button>
              `:W}
        </div>
      </ha-card>
    `}_renderNotification(t){const e=this._expandedId===t.id,i=t.icon||function(t){switch(t){case"critical":return"mdi:alert-octagon";case"error":return"mdi:alert-circle";case"warning":return"mdi:alert";case"success":return"mdi:check-circle";default:return"mdi:information"}}(t.severity),s=function(t){switch(t){case"critical":case"error":return"var(--error-color, #db4437)";case"warning":return"var(--warning-color, #ffa726)";case"success":return"var(--success-color, #43a047)";default:return"var(--info-color, #039be5)"}}(t.severity),n=this.hass?.states[t.entity];return B`
      <div
        class="notification severity-${t.severity}${e?" expanded":""}"
        data-id="${t.id}"
        @touchstart=${e=>this._onTouchStart(e,t.id)}
        @touchmove=${e=>this._onTouchMove(e,t.id)}
        @touchcancel=${this._cancelTouch}
        @touchend=${e=>this._onTouchEnd(e,t.id)}
      >
        <div class="notif-row">
          <button
            class="notif-main"
            type="button"
            aria-expanded=${e?"true":"false"}
            @click=${e=>this._onRowActivate(t.id,e)}
          >
            <div class="notif-icon" style="color: ${s}">
              <ha-icon icon="${i}"></ha-icon>
            </div>
            <div class="notif-body">
              <div class="notif-message">${t.message}</div>
              <div class="notif-meta">
                ${this._config.show_timestamp?B`<span class="notif-time"
                      >${function(t,e=Date.now()){const i=new Date(t),s=e-i.getTime();return s<6e4?"just now":s<36e5?`${Math.floor(s/6e4)}m ago`:s<864e5?`${Math.floor(s/36e5)}h ago`:i.toLocaleDateString(void 0,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})}(t.timestamp)}</span
                    >`:W}
                ${t.count>1?B`<span class="notif-count">×${t.count}</span>`:W}
              </div>
            </div>
          </button>
          <button type="button"
            class="notif-dismiss"
            aria-label=${"Dismiss "+t.message}
            @click=${e=>{e.stopPropagation(),this._dismiss(t.id)}}
            title="Dismiss"
          >
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </div>

        ${e?B`
              <div class="notif-detail">
                <div class="detail-row">
                  <span class="detail-label">Entity</span>
                  <span class="detail-value">${t.entity}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">State</span>
                  <span class="detail-value">${t.state}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">Previous</span>
                  <span class="detail-value">${t.previous}</span>
                </div>
                ${n?B`
                      <div class="detail-row">
                        <span class="detail-label">Current live</span>
                        <span class="detail-value">${n.state}</span>
                      </div>
                    `:W}
                <div class="detail-row">
                  <span class="detail-label">Triggered</span>
                  <span class="detail-value"
                    >${new Date(t.timestamp).toLocaleString()}</span
                  >
                </div>
                <div class="detail-actions">
                  ${this._isMuted(t.entity)?B`
                        <span class="detail-muted"
                          >Muted until
                          ${new Date(this._muted[t.entity]).toLocaleTimeString()}</span
                        >
                        <button type="button"
                          class="detail-btn"
                          @click=${e=>{e.stopPropagation(),this._unmuteEntity(t.entity)}}
                        >
                          Unmute
                        </button>
                      `:B`
                        <button type="button"
                          class="detail-btn"
                          @click=${e=>{e.stopPropagation(),this._muteEntity(t.entity,60)}}
                        >
                          Mute 1h
                        </button>
                        <button type="button"
                          class="detail-btn"
                          @click=${e=>{e.stopPropagation(),this._muteEntity(t.entity,1440)}}
                        >
                          Mute 24h
                        </button>
                      `}
                </div>
              </div>
            `:W}
      </div>
    `}static get styles(){return r`
      :host {
        display: block;
      }

      :host([data-empty]) { display: none !important; }

      ha-card {
        background: var(--ha-card-background, var(--card-background-color));
        border-radius: var(--ha-card-border-radius, 12px);
        overflow: hidden;
      }

      .card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 16px 8px 16px;
      }

      .header-left {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .title {
        font-size: 16px;
        font-weight: 500;
        color: var(--primary-text-color);
      }

      .badge {
        background: var(--primary-color, #03a9f4);
        color: #fff;
        font-size: 11px;
        font-weight: 600;
        min-width: 20px;
        height: 20px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 6px;
      }

      .header-right {
        display: flex;
        align-items: center;
      }

      .clear-all {
        background: none;
        border: none;
        color: var(--primary-color, #03a9f4);
        font-size: 13px;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 6px;
        transition: background 0.15s;
      }

      .clear-all:hover {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
      }

      .card-content {
        padding: 0 16px 16px 16px;
      }

      .empty {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 24px 0;
        color: var(--secondary-text-color);
        font-size: 14px;
      }

      .empty ha-icon {
        --mdc-icon-size: 20px;
        color: var(--secondary-text-color);
      }

      /* --- Notification row --- */

      .notification {
        position: relative;
        border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
        padding: 12px 0;
        touch-action: pan-y;
        user-select: none;
      }

      .notification:last-child {
        border-bottom: none;
      }

      .notif-row {
        display: flex;
        align-items: flex-start;
      }

      .notif-main {
        flex: 1;
        min-width: 0;
        background: none;
        border: 0;
        padding: 0;
        font: inherit;
        text-align: start;
        display: flex;
        align-items: flex-start;
        gap: 12px;
        cursor: pointer;
        outline: none;
      }

      .notif-main:focus-visible {
        outline: 2px solid var(--primary-color, #03a9f4);
        outline-offset: 2px;
        border-radius: 4px;
      }

      .notif-icon {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: rgba(0, 0, 0, 0.05);
      }

      .notif-icon ha-icon {
        --mdc-icon-size: 20px;
      }

      /* Severity backgrounds */
      .severity-critical .notif-icon {
        background: rgba(var(--rgb-red, 219, 68, 55), 0.12);
      }
      .severity-error .notif-icon {
        background: rgba(var(--rgb-red, 219, 68, 55), 0.12);
      }
      .severity-warning .notif-icon {
        background: rgba(var(--rgb-orange, 255, 167, 38), 0.12);
      }
      .severity-success .notif-icon {
        background: rgba(var(--rgb-green, 67, 160, 71), 0.12);
      }
      .severity-info .notif-icon {
        background: rgba(var(--rgb-blue, 3, 155, 229), 0.12);
      }

      /* Critical pulsing border */
      .severity-critical {
        border-left: 3px solid var(--error-color, #db4437);
        padding-left: 8px;
        animation: pulse-critical 2s ease-in-out infinite;
      }

      @keyframes pulse-critical {
        0%,
        100% {
          border-left-color: var(--error-color, #db4437);
        }
        50% {
          border-left-color: transparent;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .severity-critical { animation: none; }
      }

      .notif-body {
        flex: 1;
        min-width: 0;
      }

      .notif-message {
        font-size: 14px;
        color: var(--primary-text-color);
        line-height: 1.4;
        word-break: break-word;
      }

      .notif-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 2px;
      }

      .notif-time {
        font-size: 12px;
        color: var(--secondary-text-color);
      }

      .notif-count {
        font-size: 11px;
        font-weight: 600;
        color: var(--secondary-text-color);
        background: rgba(0, 0, 0, 0.06);
        padding: 1px 6px;
        border-radius: 8px;
      }

      .notif-dismiss {
        flex-shrink: 0;
        background: none;
        border: none;
        color: var(--secondary-text-color);
        cursor: pointer;
        padding: 4px;
        border-radius: 50%;
        opacity: 0;
        transition: opacity 0.15s, background 0.15s;
        --mdc-icon-size: 18px;
      }

      .notification:focus-within .notif-dismiss,
      .notification:hover .notif-dismiss {
        opacity: 1;
      }

      /* Always visible on touch */
      @media (hover: none) {
        .notif-dismiss {
          opacity: 0.6;
        }
      }

      .notif-dismiss:hover {
        background: rgba(0, 0, 0, 0.08);
      }

      /* --- Detail expand --- */

      .notif-detail {
        margin-top: 8px;
        padding: 8px 0 0 48px;
        border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.08));
      }

      .detail-row {
        display: flex;
        justify-content: space-between;
        padding: 3px 0;
        font-size: 12px;
      }

      .detail-label {
        color: var(--secondary-text-color);
        flex-shrink: 0;
        margin-right: 12px;
      }

      .detail-value {
        color: var(--primary-text-color);
        text-align: right;
        word-break: break-all;
      }

      .detail-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 8px;
        padding-bottom: 4px;
      }

      .detail-muted {
        font-size: 12px;
        color: var(--secondary-text-color);
        margin-right: auto;
      }

      .detail-btn {
        background: none;
        border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
        color: var(--primary-text-color);
        font-size: 12px;
        padding: 4px 12px;
        border-radius: 6px;
        cursor: pointer;
        transition: background 0.15s;
      }

      .detail-btn:hover {
        background: rgba(0, 0, 0, 0.05);
      }

      /* --- Show more --- */

      .show-more {
        display: block;
        width: 100%;
        background: none;
        border: none;
        color: var(--primary-color, #03a9f4);
        font-size: 13px;
        padding: 10px 0 2px 0;
        cursor: pointer;
        text-align: center;
      }

      .show-more:hover {
        text-decoration: underline;
      }
    `}}),customElements.define("notification-card-editor",class extends ot{static get properties(){return{_config:{type:Object,state:!0}}}setConfig(t){this._config={...t}}_dispatch(){this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this._config},bubbles:!0,composed:!0}))}_commitNumber(t,e,i){const s=null==i?this._config:this._config.entities[i],n={max_stored:100,visible_count:4,expiry_minutes:0};if(!t.validity.valid||null==i&&!t.value)return void(t.value=s[e]??(null==i?n[e]:""));const r=""===t.value?null:t.valueAsNumber;null==i?this._updateField(e,r):this._updateEntity(i,e,r)}_updateField(t,e){this._config={...this._config,[t]:e},this._dispatch()}_updateEntity(t,e,i){const s=[...this._config.entities||[]];s[t]={...s[t],[e]:i},this._config={...this._config,entities:s},this._dispatch()}_addEntity(){const t=[...this._config.entities||[],{entity:"",trigger:"any",severity:"info",message:"{name} changed to {state}"}];this._config={...this._config,entities:t},this._dispatch()}_removeEntity(t){const e=[...this._config.entities||[]];e.splice(t,1),this._config={...this._config,entities:e},this._dispatch()}render(){return this._config?B`
      <div class="editor">
        <div class="field">
          <label>Title</label>
          <input aria-label="Title"
            type="text"
            .value=${this._config.title||""}
            @input=${t=>this._updateField("title",t.target.value)}
          />
        </div>

        <div class="field">
          <label>Card ID (for storage isolation)</label>
          <input aria-label="Card ID (for storage isolation)"
            type="text"
            .value=${this._config.card_id||"default"}
            @change=${t=>{const e=t.target.value.trim()||"default";t.target.value=e,this._updateField("card_id",e)}}
          />
        </div>

        <div class="row">
          <div class="field half">
            <label>Visible count</label>
            <input aria-label="Visible count"
              type="number"
              min="1"
              max="50"
              .value=${this._config.visible_count??4}
              @change=${t=>this._commitNumber(t.target,"visible_count")}
            />
          </div>
          <div class="field half">
            <label>Auto-expiry (min, 0=off)</label>
            <input aria-label="Auto-expiry (min, 0=off)"
              type="number"
              min="0"
              .value=${this._config.expiry_minutes??0}
              @change=${t=>this._commitNumber(t.target,"expiry_minutes")}
            />
          </div>
        </div>

        <div class="row">
          <div class="field half">
            <label>Sort by</label>
            <select aria-label="Sort by"
              @change=${t=>this._updateField("sort_by",t.target.value)}
            >
              ${[["newest","Newest first"],["oldest","Oldest first"],["severity","Severity"]].map(([t,e])=>B`<option
                  value="${t}"
                  .selected=${(this._config.sort_by||"newest")===t}
                >
                  ${e}
                </option>`)}
            </select>
          </div>
          <div class="field half">
            <label>Max stored</label>
            <input aria-label="Max stored"
              type="number"
              min="10"
              max="500"
              .value=${this._config.max_stored??100}
              @change=${t=>this._commitNumber(t.target,"max_stored")}
            />
          </div>
        </div>

        <div class="toggles">
          ${[["hide_when_empty","Hide card when empty",!1],["show_header","Show header",!0],["show_badge","Show badge",!0],["show_clear_all","Show clear all",!0],["show_timestamp","Show timestamps",!0],["show_empty","Show empty state",!0],["group_repeated","Group repeated",!0],["keep_on_change","Keep alerts after recovery",!0],["vibrate","Vibrate on new",!1]].map(([t,e,i])=>B`
              <label class="toggle">
                <input
                  type="checkbox"
                  .checked=${this._config[t]??i}
                  @change=${e=>this._updateField(t,e.target.checked)}
                />
                ${e}
              </label>
            `)}
        </div>

        <div class="field">
          <label>Empty message</label>
          <input aria-label="Empty message" type="text" .value=${this._config.empty_text??""}
            placeholder="No notifications"
            @input=${t=>this._updateField("empty_text",t.target.value)} />
        </div>

        <div class="section-title">Entities</div>

        ${(this._config.entities||[]).map((t,e)=>B`
            <div class="entity-card">
              <div class="entity-header">
                <span class="entity-num">#${e+1}</span>
                <label class="toggle entity-enabled">
                  <input
                    type="checkbox"
                    .checked=${t.enabled??!0}
                    @change=${t=>this._updateEntity(e,"enabled",t.target.checked)}
                  />
                  Enabled
                </label>
                <button type="button"
                  aria-label=${"Remove watcher "+(e+1)}
                  class="remove-btn"
                  @click=${()=>this._removeEntity(e)}
                >
                  ✕
                </button>
              </div>

              <div class="field">
                <label>Entity</label>
                <input aria-label="Entity"
                  type="text"
                  .value=${t.entity||""}
                  @input=${t=>this._updateEntity(e,"entity",t.target.value)}
                  placeholder="sensor.temperature"
                />
              </div>

              <div class="row">
                <div class="field half">
                  <label>Trigger</label>
                  <select aria-label="Trigger"
                    @change=${t=>this._updateEntity(e,"trigger",t.target.value)}
                  >
                    ${Mt.map(e=>B`<option
                          value="${e.value}"
                          .selected=${(t.trigger||"any")===e.value}
                        >
                          ${e.label}
                        </option>`)}
                  </select>
                </div>
                <div class="field half">
                  <label>Severity</label>
                  <select aria-label="Severity"
                    @change=${t=>this._updateEntity(e,"severity",t.target.value)}
                  >
                    ${Pt.map(e=>B`<option
                          value="${e.value}"
                          .selected=${(t.severity||"info")===e.value}
                        >
                          ${e.label}
                        </option>`)}
                  </select>
                </div>
              </div>

              ${"state"===t.trigger?B`
                    <div class="field">
                      <label>Target state</label>
                      <input aria-label="Target state"
                        type="text"
                        .value=${t.state??""}
                        @input=${t=>this._updateEntity(e,"state",t.target.value)}
                      />
                    </div>
                  `:W}
              ${"above"===t.trigger||"below"===t.trigger?B`
                    <div class="field">
                      <label>Threshold</label>
                      <input aria-label="Threshold"
                        type="number"
                        step="any"
                        .value=${t.threshold??""}
                        @change=${t=>this._commitNumber(t.target,"threshold",e)}
                      />
                    </div>
                  `:W}

              <div class="field">
                <label
                  >Message template
                  <small>({name} {state} {previous} {entity})</small></label
                >
                <input
                  type="text"
                  aria-label="Message template"
                  .value=${t.message||""}
                  @input=${t=>this._updateEntity(e,"message",t.target.value)}
                  placeholder="{name} changed to {state}"
                />
              </div>

              ${t.trigger&&"any"!==t.trigger?B`
                    <div class="field">
                      <label>When the condition ends</label>
                      <select aria-label="When the condition ends"
                        @change=${t=>this._updateEntity(e,"keep_on_change","inherit"===t.target.value?null:"keep"===t.target.value)}>
                        <option value="inherit" .selected=${null==t.keep_on_change}>Use card setting</option>
                        <option value="keep" .selected=${!0===t.keep_on_change}>Keep alert</option>
                        <option value="clear" .selected=${!1===t.keep_on_change}>Clear alert</option>
                      </select>
                    </div>
                    <div class="field">
                      <label
                        >For duration
                        <small
                          >(e.g. "10m", "1h", "00:10:00" — blank =
                          instant)</small
                        ></label
                      >
                      <input
                        type="text"
                        aria-label="For duration"
                        .value=${t.for||""}
                        @input=${t=>this._updateEntity(e,"for",t.target.value||null)}
                        placeholder="10m"
                      />
                    </div>
                  `:W}

              <div class="row">
                <div class="field half">
                  <label>Icon (optional)</label>
                  <input aria-label="Icon (optional)"
                    type="text"
                    .value=${t.icon||""}
                    @input=${t=>this._updateEntity(e,"icon",t.target.value)}
                    placeholder="mdi:thermometer"
                  />
                </div>
                <div class="field half">
                  <label>Expiry min (0=global)</label>
                  <input aria-label="Expiry min (0=global)"
                    type="number"
                    min="0"
                    .value=${t.expiry_minutes??""}
                    @change=${t=>this._commitNumber(t.target,"expiry_minutes",e)}
                  />
                </div>
              </div>

              <div class="field">
                <label>Custom name (optional)</label>
                <input aria-label="Custom name (optional)"
                  type="text"
                  .value=${t.name||""}
                  @input=${t=>this._updateEntity(e,"name",t.target.value)}
                  placeholder="Override friendly name"
                />
              </div>
            </div>
          `)}

        <button type="button" class="add-btn" @click=${this._addEntity}>
          + Add entity
        </button>
      </div>
    `:B``}static get styles(){return r`
      .editor {
        padding: 16px;
      }

      .field {
        margin-bottom: 12px;
      }

      .field label {
        display: block;
        font-size: 12px;
        font-weight: 500;
        color: var(--secondary-text-color);
        margin-bottom: 4px;
      }

      .field label small {
        font-weight: 400;
        opacity: 0.7;
      }

      .field input,
      .field select {
        width: 100%;
        padding: 8px;
        border: 1px solid var(--divider-color, #ccc);
        border-radius: 6px;
        font-size: 14px;
        background: var(--ha-card-background, #fff);
        color: var(--primary-text-color);
        box-sizing: border-box;
      }

      .row {
        display: flex;
        gap: 12px;
      }

      .half {
        flex: 1;
      }

      .toggles {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 16px;
      }

      .toggle {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 13px;
        color: var(--primary-text-color);
        cursor: pointer;
      }

      .section-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--primary-text-color);
        margin: 16px 0 12px 0;
        padding-bottom: 4px;
        border-bottom: 1px solid var(--divider-color, #eee);
      }

      .entity-card {
        border: 1px solid var(--divider-color, #ddd);
        border-radius: 8px;
        padding: 12px;
        margin-bottom: 12px;
        background: rgba(0, 0, 0, 0.02);
      }

      .entity-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
      }

      .entity-enabled {
        margin-left: auto;
        font-size: 12px;
      }

      .entity-num {
        font-size: 12px;
        font-weight: 600;
        color: var(--secondary-text-color);
      }

      .remove-btn {
        background: none;
        border: none;
        color: var(--error-color, #db4437);
        font-size: 16px;
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 4px;
      }

      .remove-btn:hover {
        background: rgba(var(--rgb-red, 219, 68, 55), 0.1);
      }

      .add-btn {
        display: block;
        width: 100%;
        padding: 10px;
        border: 2px dashed var(--divider-color, #ccc);
        border-radius: 8px;
        background: none;
        color: var(--primary-color, #03a9f4);
        font-size: 14px;
        cursor: pointer;
        transition: background 0.15s;
      }

      .add-btn:hover {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.05);
      }
    `}}),window.customCards=window.customCards||[],window.customCards.push({type:"notification-card",name:"Notification Card",description:"Entity-driven notification center with swipe dismiss, severity levels, auto-expiry, and grouped alerts.",preview:!0,documentationURL:"https://github.com/robmarkoski/ha-notification-card"}),console.info("%c NOTIFICATION-CARD %c v2.3.0 ","color: white; background: #03a9f4; font-weight: bold; padding: 2px 6px; border-radius: 4px 0 0 4px;","color: #03a9f4; background: white; font-weight: bold; padding: 2px 6px; border-radius: 0 4px 4px 0; border: 1px solid #03a9f4;");
