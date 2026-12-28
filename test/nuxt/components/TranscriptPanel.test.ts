import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { locales } from '~/config/locales';
import TranscriptPanel from '~/features/player/TranscriptPanel.vue';

const VTT = `WEBVTT

00:00.000 --> 00:02.000
alpha

00:02.000 --> 00:04.000
beta gamma
`;

// Nuxt auto-imports `$fetch`, so vi.stubGlobal does not reach it here
const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));
mockNuxtImport('$fetch', () => fetchMock);

beforeEach(() => {
  fetchMock.mockResolvedValue(VTT);
});

let wrapper: Awaited<ReturnType<typeof mountPanel>>;
afterEach(() => {
  wrapper.unmount();
  fetchMock.mockReset();
  clearNuxtData();
});

async function mountPanel(currentTime: number) {
  const panel = await mountSuspended(TranscriptPanel, {
    props: { vttUrl: 'https://cdn.test/sub.vtt', currentTime },
  });
  await flushPromises();
  await flushPromises();
  return panel;
}

describe('TranscriptPanel', () => {
  it('marks the cue active for the current time', async() => {
    wrapper = await mountPanel(3);
    expect(wrapper.find('.cue--active').text()).toContain('beta gamma');
  });

  it('marks no cue before the first one', async() => {
    wrapper = await mountPanel(-1);
    expect(wrapper.find('.cue--active').exists()).toBe(false);
  });

  it('renders every cue from the fetched VTT', async() => {
    wrapper = await mountPanel(0);
    const cues = wrapper.findAll('.cue');
    expect(cues).toHaveLength(2);
    expect(cues[0]!.text()).toContain('alpha');
    expect(cues[1]!.text()).toContain('beta gamma');
  });

  it('emits seek with the cue start when a cue is clicked', async() => {
    wrapper = await mountPanel(0);
    await wrapper.findAll('.cue')[1]!.trigger('click');
    expect(wrapper.emitted('seek')?.[0]).toEqual([2]);
  });

  it('does not jump when words were selected', async() => {
    const selection = vi.spyOn(window, 'getSelection').mockReturnValue({ type: 'Range' } as Selection);
    wrapper = await mountPanel(0);
    await wrapper.findAll('.cue')[1]!.trigger('click');
    selection.mockRestore();
    expect(wrapper.emitted('seek')).toBeUndefined();
  });

  it('works with the keyboard', async() => {
    wrapper = await mountPanel(0);
    await wrapper.findAll('.cue')[1]!.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('seek')?.[0]).toEqual([2]);
  });

  it('shows only the cues with the search text, and marks it', async() => {
    fetchMock.mockResolvedValue(VTT.replace('beta gamma', 'Gamma (beta) gamma'));
    wrapper = await mountPanel(0);
    const search = wrapper.findComponent({ name: 'VTextField' });

    await search.setValue('gamma ');
    expect(wrapper.findAll('.cue')).toHaveLength(1);
    expect(wrapper.findAll('mark').map(mark => mark.text())).toEqual(['Gamma', 'gamma']);
    expect(wrapper.find('.cue').text()).toContain('Gamma (beta) gamma');
    expect(search.props('suffix')).toBe('1 / 2');

    await search.setValue('(b');
    expect(wrapper.findAll('mark').map(mark => mark.text())).toEqual(['(b']);

    await search.setValue('delta');
    expect(wrapper.text()).toContain(locales.en.noSearchResultsText);

    // What the field gives when it is cleared
    await search.setValue(null);
    expect(wrapper.findAll('.cue')).toHaveLength(2);
  });

  it('takes both apostrophes for the same', async() => {
    fetchMock.mockResolvedValue(VTT.replace('alpha', 'don’t').replace('beta', 'don\'t'));
    wrapper = await mountPanel(0);
    for (const text of ['don\'t', 'don’t']) {
      await wrapper.findComponent({ name: 'VTextField' }).setValue(text);
      expect(wrapper.findAll('mark').map(mark => mark.text())).toEqual(['don’t', 'don\'t']);
    }
  });

  it('ends the search with Escape, and only then lets it through', async() => {
    wrapper = await mountPanel(0);
    await wrapper.findComponent({ name: 'VTextField' }).setValue('alpha');
    const escape = vi.fn();
    wrapper.element.parentElement!.addEventListener('keydown', escape);

    await wrapper.find('input').trigger('keydown', { key: 'Escape' });
    expect(wrapper.findAll('.cue')).toHaveLength(2);
    expect(escape).not.toHaveBeenCalled();
    await wrapper.find('input').trigger('keydown', { key: 'Escape' });
    expect(escape).toHaveBeenCalledOnce();
  });

  it.each([
    ['the wheel', 'wheel', {}],
    ['the scroll bar', 'pointerdown', {}],
    ['the arrow keys', 'keyup', { key: 'ArrowDown' }],
  ])('follows the video until somebody scrolls with %s, and again after the button', async(_, event, options) => {
    const scrollTo = vi.spyOn(Element.prototype, 'scrollTo').mockImplementation(() => {});
    wrapper = await mountPanel(0);
    expect(scrollTo).toHaveBeenCalledTimes(1);

    await wrapper.find('.cue-list').trigger(event, options);
    await wrapper.setProps({ currentTime: 3 });
    expect(scrollTo).toHaveBeenCalledTimes(1);

    await wrapper.find('.resume-btn').trigger('click');
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(wrapper.find('.resume-btn').exists()).toBe(false);
    scrollTo.mockRestore();
  });

  it('shows the last subtitles that were asked for, whichever come in first', async() => {
    const answers: Record<string, (vtt: string) => void> = {};
    wrapper = await mountPanel(0);
    fetchMock.mockImplementation((url: string) => new Promise(resolve => {
      answers[url] = resolve;
    }));
    await wrapper.setProps({ vttUrl: 'slow.vtt' });
    await wrapper.setProps({ vttUrl: 'fast.vtt' });

    answers['fast.vtt']!(VTT.replace('alpha', 'fast'));
    await flushPromises();
    answers['slow.vtt']!(VTT.replace('alpha', 'slow'));
    await flushPromises();
    expect(wrapper.find('.cue').text()).toContain('fast');
  });

  it('offers to try again when the subtitles do not load', async() => {
    fetchMock.mockRejectedValue(new Error('offline'));
    wrapper = await mountPanel(0);
    expect(wrapper.findAll('.cue')).toHaveLength(0);

    fetchMock.mockResolvedValue(VTT);
    await wrapper.find('.v-alert button').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.cue')).toHaveLength(2);
  });
});
