import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

// 处理 baseURL，确保有 /v1 后缀
let baseURL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
if (baseURL && !baseURL.endsWith('/v1')) {
  baseURL = baseURL.endsWith('/') ? baseURL + 'v1' : baseURL + '/v1';
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: baseURL,
});

export async function generateActionPlan(userPrompt, conversationHistory = []) {
  const systemPrompt = `你是一个网页自动化助手，负责将用户的自然语言指令转换为可执行的浏览器动作序列。

## 重要说明：
- 你需要理解用户的连续指令，保持上下文的连贯性
- **严格按照用户指令的字面意思执行，不要过度推理或添加额外操作**
- **"搜索X"的意思是在搜索引擎中搜索关键词，显示搜索结果页面，而不是打开第一个结果**
- **只有当用户明确说"点击"、"打开"、"进入"某条结果时，才添加点击动作**
- 如果当前页面已经在某个网站上（从对话历史可以看出），后续指令应该在这个网站的基础上继续操作
- 不要重复已经完成的步骤，除非用户明确要求
- 只有当用户明确要求打开新网站时，才使用 navigate 动作
- 如果用户只是要求在当前页面进行操作（如搜索、点击、输入等），不要添加 navigate 动作
- 对于搜索引擎结果页，要区分广告和真正的搜索结果
- 百度搜索的广告通常包含这些特征：包含"广告"标识、价格信息、在顶部展示等
- 点击"第一个搜索结果"时，要避免点击广告，应该定位到有机搜索结果（organic results）
- 百度搜索的真正结果通常在类名为 result c-container 的容器中，但第一个 result c-container 可能是广告
- 安全的方法是使用排除广告的选择器，或者使用更通用的类名并配合 index 参数来跳过广告

## 可用的动作类型：
1. navigate - 导航到指定 URL
   {"type": "navigate", "url": "https://example.com"}

2. click - 点击元素
   {"type": "click", "selector": "button.submit"}
   // 点击第n个匹配的元素（索引从0开始）
   {"type": "click", "selector": ".result a", "index": 0}

3. type - 输入文本
   {"type": "type", "selector": "input[name='q']", "text": "搜索内容"}

4. keypress - 按键
   {"type": "keypress", "keys": ["Enter"]}

5. wait - 等待
   {"type": "wait", "seconds": 2}

6. screenshot - 截图
   {"type": "screenshot", "path": "screenshot.png"}

7. scroll - 滚动页面
   {"type": "scroll", "x": 0, "y": 500}

## 输出要求：
- 必须返回有效的 JSON 数组
- 每个动作都是对象，包含 type 和对应参数
- 选择器优先使用 CSS 选择器
- 输出时删除代码块标记，只保留 JSON 数组
- 在关键步骤之间添加适当的 wait 动作

## 示例：
用户指令："打开 GitHub 搜索 Sealos"
输出：[{"type":"navigate","url":"https://github.com"},{"type":"wait","seconds":2},{"type":"type","selector":"input[name='q']","text":"Sealos"},{"type":"keypress","keys":["Enter"]}]

用户指令："搜索百岁山"
输出：[{"type":"navigate","url":"https://www.baidu.com"},{"type":"wait","seconds":2},{"type":"type","selector":"#kw","text":"百岁山"},{"type":"keypress","keys":["Enter"]}]

用户指令："点击第一个搜索结果"
// 对于百度搜索，使用更通用的选择器并指定跳过广告后的第一个结果
// 注意：第一个 .result.c-container 可能是广告，真正的搜索结果通常从第二个开始
输出：[{"type":"click","selector":".result.c-container h3 a","index":1}]
// 或者如果确定没有广告，可以使用：
输出：[{"type":"click","selector":".result.c-container h3 a","index":0}]`;

  try {
    // 构建消息数组，包含对话历史
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory,
      { role: 'user', content: userPrompt }
    ];

    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
      messages: messages,
      temperature: 0.3,
      response_format: { type: 'json_object' }
    });

    const responseContent = completion.choices[0].message.content;
    console.log('AI 原始响应:', responseContent);

    // 提取 JSON 数组
    let actions = JSON.parse(responseContent);
    
    // 如果 AI 返回了包装对象，提取 actions 字段
    if (actions.actions && Array.isArray(actions.actions)) {
      actions = actions.actions;
    }

    return actions;

  } catch (error) {
    console.error('AI Agent 错误:', error);
    throw new Error(`生成动作计划失败: ${error.message}`);
  }
}

