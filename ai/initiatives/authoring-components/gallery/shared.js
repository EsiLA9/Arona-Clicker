// Each page owns its data. The gallery only coordinates the presentation controls.
function mountSample(create, render) {
  const states = new Map();
  const scene = document.querySelector('#scene');
  const width = document.querySelector('#width');
  function show() {
    const key = scene.selectedIndex;
    if (!states.has(key)) states.set(key, create(key));
    render(states.get(key));
  }
  scene.onchange = show;
  width.onchange = () => document.documentElement.style.setProperty('--inspector', width.value + 'px');
  document.querySelector('#reset').onclick = () => {
    states.delete(scene.selectedIndex);
    show();
  };
  show();
}
