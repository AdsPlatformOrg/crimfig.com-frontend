(function (wp) {
  const { createElement } = wp.element;
  const { SelectControl, ToggleControl } = wp.components;

  wp.blocks.registerBlockType('crimfig/ad-slot', {
    edit({ attributes, setAttributes }) {
      const choices = window.crimfigAdsSlots || [];
      return createElement('div', wp.blockEditor.useBlockProps(),
        createElement(SelectControl, {
          label: 'Crimfig ad slot',
          value: attributes.slot,
          options: [{ label: 'Choose a slot', value: '' }, ...choices],
          onChange: (slot) => setAttributes({ slot }),
        }),
        createElement(ToggleControl, {
          label: 'Pause this placement',
          checked: attributes.paused,
          onChange: (paused) => setAttributes({ paused }),
        }),
        createElement('p', null, 'Editor preview. Live ads appear on the published page.')
      );
    },
    save() {
      return null;
    },
  });
})(window.wp);
