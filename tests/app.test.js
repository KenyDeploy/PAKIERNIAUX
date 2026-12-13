import test from 'node:test';
import assert from 'node:assert/strict';
import React, { act } from 'react';
import { Window } from 'happy-dom';
import { createServer } from 'vite';

test('UI saves real sets, restores a draft, updates history, chart and body changes', async () => {
  const window = new Window({url:'http://localhost:5173'});
  for(const key of ['window','document','navigator','localStorage','HTMLElement','HTMLInputElement','Event','MouseEvent','FormData']) Object.defineProperty(globalThis,key,{value:key==='window'?window:window[key],configurable:true,writable:true});
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = await import('react-dom/client');
  const server = await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
  let root;
  try {
    const {default:App} = await server.ssrLoadModule('/src/App.jsx');
    const container = document.createElement('div');document.body.append(container);
    root=createRoot(container);await act(()=>root.render(React.createElement(App)));
    const button = name => [...container.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label') || b.textContent.trim())===name);
    const click = async name => {const b=button(name);assert.ok(b,`Missing button: ${name}`);await act(()=>b.click());};
    const input = async (selector,value) => {const el=container.querySelector(selector);assert.ok(el,selector);await act(()=>{const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(el,value);el.dispatchEvent(new window.Event('input',{bubbles:true}));el.dispatchEvent(new window.Event('change',{bubbles:true}));});};
    await click('Rozpocznij trening');
    await input('[aria-label="Ciężar serii 1"]','22,5');
    await input('[aria-label="Powtórzenia serii 1"]','8');
    await click('Zatwierdź serię 1');
    assert.equal(container.querySelectorAll('.counters').length,1);
    let data=JSON.parse(localStorage.getItem('pakiernia.v2.local')).data;
    assert.equal(data.activeSession.exercises[0].sets[0].weight,'22,5');
    assert.equal(data.activeSession.exercises[0].sets[0].completed,true);
    await act(()=>root.unmount());root=createRoot(container);await act(()=>root.render(React.createElement(App)));
    await click('Wznów rozpoczęty trening');
    await click('Cała sesja');assert.match(container.querySelector('.overview').textContent,/22,5/);
    await click('Ćwiczenie');await click('Edytuj serię 1');
    assert.equal(container.querySelector('[aria-label="Ciężar serii 1"]').value,'22,5');
    for(let i=1;i<data.activeSession.exercises.length;i++)await click('Następne ćwiczenie');
    await click('Cała sesja');await click('Zakończ trening');await click('Zapisz trening');
    data=JSON.parse(localStorage.getItem('pakiernia.v2.local')).data;
    assert.equal(data.workouts.length,1);assert.equal(data.workouts[0].volume,180);
    assert.equal(data.activeSession,null);assert.match(container.textContent,/Trening zapisany/);
    await click('Progres');
    const result = container.querySelector('.strength-row');assert.match(result.textContent,/22,5/);
    await act(() => result.click());assert.match(container.querySelector('.strength-detail').textContent,/22,5/);
    await click('Sylwetka');
    for(const [date,biceps] of [['2026-10-22','37'],['2026-10-29','38']]) {
      await click(date === "2026-10-22" ? "Dodaj pierwszy pomiar" : "Dodaj pomiar");
      await input('input[name="date"]',date);await input('input[name="bicepsRight"]',biceps);
      await act(()=>container.querySelector('.measurement-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
    }
    const metric = container.querySelector('[aria-label="Wybierz pomiar"]');
    await act(()=>{metric.value='bicepsRight';metric.dispatchEvent(new window.Event('change',{bubbles:true}));});
    assert.match(container.querySelector('[data-testid="measurement-change"]').textContent,/\+1 cm względem poprzedniego zapisu/);
  } finally {if(root)await act(()=>root.unmount());await server.close();window.happyDOM.abort();}
});
