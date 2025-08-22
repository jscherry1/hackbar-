'use strict';

let referer;
let user_agent;
let cookie;
let method;
let postDataCurrent = [];

// 监听 POST 请求并缓存 body
function setCurrentPostData(e) {
  if (e.method === "POST" && e.requestBody) {
    let rawData = e.requestBody.formData;
    let post_data_array = [];
    for (let key in rawData) {
      if (rawData.hasOwnProperty(key)) {
        let item = key + "=" + rawData[key];
        post_data_array.push(item);
      }
    }
    chrome.tabs.query({ currentWindow: true, active: true }, (tabArray) => {
      if (tabArray.length > 0) {
        const currentTabId = tabArray[0].id;
        postDataCurrent.push({ tabId: currentTabId, data: post_data_array.join("&") });
      }
    });
  }
}

function getCurrentPostData(currentTabId) {
  for (let i = 0; i < postDataCurrent.length; i++) {
    if (postDataCurrent[i].tabId === currentTabId) {
      return postDataCurrent[i].data;
    }
  }
  return null;
}

// 重写请求头
function rewriteHeaders(e) {
  let index_referer = -1,
    index_user_agent = -1,
    index_cookie = -1;

  for (let i = 0; i < e.requestHeaders.length; i++) {
    let v = e.requestHeaders[i];
    switch (v.name.toLowerCase()) {
      case 'referer':
        index_referer = i;
        break;
      case 'user-agent':
        index_user_agent = i;
        break;
      case 'cookie':
        index_cookie = i;
        break;
    }
  }

  if (referer) {
    if (index_referer !== -1) {
      e.requestHeaders[index_referer].value = referer;
    } else {
      e.requestHeaders.push({ name: "Referer", value: referer });
    }
  }

  if (user_agent) {
    if (index_user_agent !== -1) {
      e.requestHeaders[index_user_agent].value = user_agent;
    } else {
      e.requestHeaders.push({ name: "User-Agent", value: user_agent });
    }
  }

  if (cookie) {
    if (index_cookie !== -1) {
      e.requestHeaders[index_cookie].value = cookie;
    } else {
      e.requestHeaders.push({ name: "Cookie", value: cookie });
    }
  }

  return { requestHeaders: e.requestHeaders };
}

// 处理消息
function handleMessage(request, sender, sendResponse) {
  if (sender.url !== chrome.runtime.getURL("/theme/hackbar-panel.html")) {
    return;
  }

  const tabId = request.tabId;
  const action = request.action;

  switch (action) {
    case 'send_requests':
      const Data = request.data;
      const url = Data.url;
      method = Data.method;
      referer = Data.referer;
      user_agent = Data.user_agent;
      cookie = Data.cookie;

      if (method === 'GET') {
        chrome.tabs.update(tabId, { url: url });
      } else {
        const post_data = JSON.stringify(Data.post_data);

        chrome.scripting.executeScript({
          target: { tabId: tabId },
          func: (pd, u) => {
            let post_data = pd;
            let url = u;
          },
          args: [encodeURIComponent(post_data), encodeURIComponent(url)]
        }, () => {
          chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['theme/js/post_form.js']
          });
        });
      }

      chrome.webRequest.onBeforeSendHeaders.addListener(
        rewriteHeaders,
        { urls: ["<all_urls>"], tabId: tabId },
        ["blocking", "requestHeaders"]
      );

      sendResponse({ status: true });
      break;

    case 'load_url':
      chrome.tabs.get(tabId, (tab) => {
        const data = getCurrentPostData(tabId);
        sendResponse({ url: tab.url, data: data });
      });
      break;
  }

  return true;
}

// 注册事件监听
chrome.webRequest.onBeforeRequest.addListener(
  setCurrentPostData,
  { urls: ["<all_urls>"] },
  ["requestBody"]
);

chrome.runtime.onMessage.addListener(handleMessage);
