document.getElementById("getUrlBtn").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs.length > 0) {
      document.getElementById("currentUrl").innerText = "当前URL: " + tabs[0].url;
    }
  });
});

document.getElementById("openUrlBtn").addEventListener("click", () => {
  const url = document.getElementById("customUrl").value.trim();
  if (url) {
    chrome.tabs.create({ url: url });
  } else {
    alert("请输入一个有效的URL");
  }
});
