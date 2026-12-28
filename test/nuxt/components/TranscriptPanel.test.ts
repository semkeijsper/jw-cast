import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TranscriptPanel from '~/features/player/TranscriptPanel.vue';

// The search-filter/highlight logic is unit-tested in test/unit/transcript.test.ts
// (highlightSegments); these mounts cover the DOM wiring instead.

const VTT = `WEBVTT

00:00.000 --> 00:02.000
alpha

00:02.000 --> 00:04.000
beta gamma
`;

// The VTT is fetched with Nuxt's auto-imported `$fetch`; mock that auto-import
// (a plain vi.stubGlobal no longer intercepts it under @nuxt/test-utils).
const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }));
mockNuxtImport('$fetch', () => fetchMock);

beforeEach(() => {
  fetchMock.mockResolvedValue(VTT);
});

afterEach(() => {
  fetchMock.mockReset();
  clearNuxtData();
});

async function mountPanel(currentTime: number) {
  const wrapper = await mountSuspended(TranscriptPanel, {
    props: { vttUrl: 'https://cdn.test/sub.vtt', currentTime },
  });
  await flushPromises();
  await flushPromises();
  return wrapper;
}

describe('TranscriptPanel', () => {
  it('marks the cue active for the current time', async() => {
    const wrapper = await mountPanel(3);
    expect(wrapper.find('.cue-active').text()).toContain('beta gamma');
  });

  it('renders every cue from the fetched VTT', async() => {
    const wrapper = await mountPanel(0);
    const cues = wrapper.findAll('.cue');
    expect(cues).toHaveLength(2);
    expect(cues[0]!.text()).toContain('alpha');
    expect(cues[1]!.text()).toContain('beta gamma');
  });

  it('emits seek with the cue start when a cue is clicked', async() => {
    const wrapper = await mountPanel(0);
    await wrapper.findAll('.cue')[1]!.trigger('click');
    expect(wrapper.emitted('seek')?.[0]).toEqual([2]);
  });

  it('shows the last subtitles that were asked for, whichever come in first', async() => {
    const answers: Record<string, (vtt: string) => void> = {};
    const wrapper = await mountPanel(0);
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
    const wrapper = await mountPanel(0);
    expect(wrapper.findAll('.cue')).toHaveLength(0);

    fetchMock.mockResolvedValue(VTT);
    await wrapper.find('.v-alert button').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.cue')).toHaveLength(2);
  });
});
