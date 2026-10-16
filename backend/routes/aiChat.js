const express = require('express');
const router = express.Router();

router.post('/chat', async (req, res) => {
  try {
    const { message } = req.body;
    const pool = req.app.locals.introPool;

    // 从数据库查询员工信息
    const { rows: employees } = await pool.query('SELECT * FROM employees');
    
    const employeeInfo = employees.map(e => {
      const skillsList = Array.isArray(e.skills) && e.skills.length ? e.skills.join(', ') : '未填写';
      const detailsArray = Array.isArray(e.details) ? e.details : [];
      const interestsList = Array.isArray(e.interests) && e.interests.length
        ? e.interests.join(', ')
        : detailsArray[2] || '未填写';
      const gender = e.gender || '未知';
      return `- ${e.name} (${e.title}, ${gender}): ${e.bio} | 专长: ${skillsList} | 兴趣爱好: ${interestsList}`;
    }).join('\n');

    // 调用你们公司的API
    const response = await fetch('https://aigw.ldjp-ai.link/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.INTERNAL_API_KEY}`
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5',
        messages: [
          {
            role: 'user',
            content: `你是公司的HR助手。根据以下员工信息回答用户的问题。

员工列表：
${employeeInfo}

用户问题：${message}`
          }
        ]
      })
    });

    const data = await response.json();

    // 检查是否有错误
    if (!response.ok || !data.choices) {
      console.error('API错误:', data);
      return res.status(400).json({ error: data.error?.message || '未知错误' });
    }

    res.json({
      reply: data.choices[0].message.content
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
