<script lang="ts">
  import '@crewstead/ui/slider.css';
  import '@crewstead/ui/backdrop-settings.css';
  let {
    dim = $bindable(),
    blur = $bindable(),
  }: {
    dim: number;
    blur: number;
  } = $props();
  const id = $props.id();
</script>

{#snippet slider(
  name: string,
  label: string,
  most: number,
  value: number,
  set: (to: number) => void,
)}
  <label for={`${id}-${name}`}>{label}</label>
  <input
    id={`${id}-${name}`}
    class="slider"
    type="range"
    min="0"
    max={most}
    step="5"
    {value}
    style:--fill={`${(value / most) * 100}%`}
    oninput={(event) => set(Number(event.currentTarget.value))}
  />
  <output for={`${id}-${name}`}>{value}%</output>
{/snippet}

<!-- A picture's dimming and blur, in the preview before it is saved. -->
<div class="backdrop-controls">
  {@render slider('dim', 'Dimming', 90, dim, (to) => (dim = to))}
  {@render slider('blur', 'Blur', 100, blur, (to) => (blur = to))}
</div>
