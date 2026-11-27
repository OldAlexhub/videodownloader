import React from 'react';
import {Linking, Modal} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {DEFAULT_SETTINGS} from '../src/types';

jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn().mockResolvedValue(null), setItem: jest.fn().mockResolvedValue(undefined)}));
jest.mock('@react-native-clipboard/clipboard', () => ({setString: jest.fn()}));
jest.mock('react-native-google-mobile-ads', () => ({AdsConsent: {}}));
jest.mock('../src/ads/AdConsentContext', () => ({publishAdsConsent: jest.fn()}));
const mockContext = {
  settings: {...DEFAULT_SETTINGS, behavioralConsent: 'granted', usageInsightsEnabled: true},
  updateSettings: jest.fn().mockResolvedValue(undefined), clearHistory: jest.fn(), clearBookmarks: jest.fn(),
  clearDetectedMedia: jest.fn(), clearBrowserSession: jest.fn(), refreshDownloads: jest.fn(),
};
jest.mock('../src/context/AppContext', () => ({useApp: () => mockContext}));
jest.mock('../src/native/DownloadManager', () => ({downloadManager: {
  getBrowserInfo: jest.fn().mockResolvedValue({packageName: 'webview', versionName: '1'}),
  deleteServerAnalytics: jest.fn().mockResolvedValue(true),
  requestData: jest.fn().mockResolvedValue({reference: 'test-reference', code: 'test-code', expiresAt: 'later'}),
  clearAllData: jest.fn(),
}}));
jest.mock('../src/components/ScreenContainer', () => {
  const {View, ScrollView} = require('react-native');
  return {SafeBottomSheet: View, SafeModalScreen: View, SafeScrollView: ScrollView};
});
jest.mock('lucide-react-native', () => {
  const {View} = require('react-native');
  return Object.fromEntries('ChevronRight Cookie Database Download Folder Globe2 Info LockKeyhole RotateCcw Search ShieldCheck Trash2 Wifi X'.split(' ').map(name => [name, View]));
});

import {SettingsScreen} from '../src/screens/SettingsScreen';
import {DeleteDataSheet} from '../src/components/DeleteDataSheet';
import {downloadManager} from '../src/native/DownloadManager';

let renderer: TestRenderer.ReactTestRenderer;
const sheet = () => renderer.root.findByType(DeleteDataSheet);
const button = (label: string, root = renderer.root) => root.findAll(node => typeof node.props.onPress === 'function'
  && node.findAll(child => child.props.children === label).length > 0)[0];
const textContent = () => sheet().findAll(node => typeof node.props.children === 'string').map(node => node.props.children).join(' ');
const collectionSwitch = () => sheet().findAllByProps({accessibilityLabel: 'Stop future analytics collection'})[0];
const open = async () => {await act(async () => button('Delete my data').props.onPress());};
const confirm = async () => {await act(async () => button('Delete my data', sheet()).props.onPress());};

beforeEach(async () => {
  jest.clearAllMocks();
  mockContext.updateSettings.mockResolvedValue(undefined);
  jest.mocked(downloadManager.deleteServerAnalytics).mockResolvedValue(true);
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await act(async () => {renderer = TestRenderer.create(<SettingsScreen />);});
});
afterEach(async () => {await act(async () => renderer.unmount()); jest.restoreAllMocks();});

test('opening and cancelling deletion sends no request and does not change consent', async () => {
  expect(button('Request data deletion')).toBeUndefined();
  await open();
  expect(collectionSwitch().props.value).toBe(true);
  expect(textContent()).toContain('Downloaded files, bookmarks and browser history stay');
  await act(async () => button('Cancel', sheet()).props.onPress());
  expect(renderer.root.findAllByType(DeleteDataSheet)).toHaveLength(0);
  expect(downloadManager.deleteServerAnalytics).not.toHaveBeenCalled();
  expect(mockContext.updateSettings).not.toHaveBeenCalled();
  expect(Linking.openURL).not.toHaveBeenCalled();
});

test('self-service deletion persists opt-out before calling the endpoint and confirms only after success', async () => {
  await open();
  await confirm();
  expect(mockContext.updateSettings).toHaveBeenCalledWith({analyticsEnabled: false, usageInsightsEnabled: false,
    behavioralConsent: 'denied', consentUpdatedAt: expect.any(Number)}, {requirePersistence: true});
  expect(mockContext.updateSettings.mock.invocationCallOrder[0]).toBeLessThan(jest.mocked(downloadManager.deleteServerAnalytics).mock.invocationCallOrder[0]);
  expect(textContent()).toContain('Old Alex Hub confirmed deletion');
  expect(textContent()).toContain('Analytics sharing and Insights consent are now off');
  expect(downloadManager.requestData).not.toHaveBeenCalled();
  expect(downloadManager.clearAllData).not.toHaveBeenCalled();
  expect(mockContext.clearHistory).not.toHaveBeenCalled();
  expect(mockContext.clearBookmarks).not.toHaveBeenCalled();
  expect(Linking.openURL).not.toHaveBeenCalled();
  await act(async () => button('Done', sheet()).props.onPress());
  expect(renderer.root.findAllByType(DeleteDataSheet)).toHaveLength(0);
});

test('users can delete existing analytics without changing collection choices', async () => {
  await open();
  await act(async () => collectionSwitch().props.onValueChange(false));
  await confirm();
  expect(mockContext.updateSettings).not.toHaveBeenCalled();
  expect(downloadManager.deleteServerAnalytics).toHaveBeenCalledTimes(1);
  expect(textContent()).toContain('Your collection choices are unchanged');
});

test.each(['unconfirmed', 'offline'])('unconfirmed deletion offers retry without claiming success (%s)', async result => {
  if (result === 'offline') jest.mocked(downloadManager.deleteServerAnalytics).mockRejectedValueOnce(new Error('offline'));
  else jest.mocked(downloadManager.deleteServerAnalytics).mockResolvedValueOnce(false);
  await open();
  await confirm();
  expect(textContent()).toContain('Deletion could not be confirmed');
  expect(textContent()).toContain('Analytics sharing is off while you retry');
  expect(textContent()).not.toContain('Old Alex Hub confirmed deletion');
  expect(Linking.openURL).not.toHaveBeenCalled();
  await act(async () => button('Retry deletion', sheet()).props.onPress());
  expect(textContent()).toContain('Old Alex Hub confirmed deletion');
  expect(downloadManager.deleteServerAnalytics).toHaveBeenCalledTimes(2);
});

test('failure to persist privacy choices stops deletion without claiming that analytics is off', async () => {
  mockContext.updateSettings.mockRejectedValueOnce(new Error('storage unavailable'));
  await open();
  await confirm();
  expect(downloadManager.deleteServerAnalytics).not.toHaveBeenCalled();
  expect(textContent()).toContain('Your privacy choices could not be saved');
  expect(textContent()).not.toContain('Analytics sharing is off');
});

test('pending deletion cannot be submitted twice or dismissed with Android Back', async () => {
  let finish!: (deleted: boolean) => void;
  jest.mocked(downloadManager.deleteServerAnalytics).mockReturnValueOnce(new Promise(resolve => {finish = resolve;}));
  await open();
  const submit = button('Delete my data', sheet());
  await act(async () => {submit.props.onPress(); submit.props.onPress();});
  expect(downloadManager.deleteServerAnalytics).toHaveBeenCalledTimes(1);
  expect(button('Cancel', sheet()).props.disabled).toBe(true);
  expect(collectionSwitch().props.disabled).toBe(true);
  await act(async () => sheet().findByType(Modal).props.onRequestClose());
  expect(renderer.root.findAllByType(DeleteDataSheet)).toHaveLength(1);
  await act(async () => finish(true));
  expect(textContent()).toContain('Old Alex Hub confirmed deletion');
});

test('support email remains a deliberate fallback with a verified request code', async () => {
  await open();
  await act(async () => button('Contact privacy support', sheet()).props.onPress());
  expect(downloadManager.requestData).toHaveBeenCalledWith('delete');
  expect(decodeURIComponent(jest.mocked(Linking.openURL).mock.calls[0][0])).toContain('Verified request code: test-code');
  expect(downloadManager.deleteServerAnalytics).not.toHaveBeenCalled();
});
