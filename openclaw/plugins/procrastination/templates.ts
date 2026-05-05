// Fallback templates for procrastination simulation when LLM is unavailable

export const SIM_FALLBACK_TEMPLATES: Record<string, { checkpointName: string; doScenario: string; giveupScenario: string }[]> = {
  study: [
    {
      checkpointName: "把书/资料放在桌上",
      doScenario: "你把学习资料铺开在桌上，这一步看起来很简单，但你已经开始行动了。",
      giveupScenario: "书还在书包里，你决定先躺一会。结果一躺就是两小时。",
    },
    {
      checkpointName: "阅读第一个知识点",
      doScenario: "你开始阅读，发现这个知识点没有想象中难。理解力全开！",
      giveupScenario: "你打开了游戏「就看5分钟」，然后5分钟变成了2小时。",
    },
    {
      checkpointName: "做第一道练习题",
      doScenario: "你做对了第一道题！正确率100%，信心大增。",
      giveupScenario: "练习题太难了，你决定先看答案...然后答案也没看就关上了书。",
    },
    {
      checkpointName: "复习并整理笔记",
      doScenario: "笔记整理好了，知识点串联起来了。你发现自己其实学了不少东西。",
      giveupScenario: "整理笔记？太麻烦了。你决定「考前突击」——然后考前一天慌了。",
    },
  ],
  homework: [
    {
      checkpointName: "创建作业文件",
      doScenario: "空白文档创建好了，万事开头难，你已经开头了。",
      giveupScenario: "你打开了 B站「就放松一下」，结果看了一个又一个视频。",
    },
    {
      checkpointName: "写下第一行/第一个要点",
      doScenario: "第一行写出来了！写作的惯性开始起作用，后面的内容会越来越顺。",
      giveupScenario: "标题都懒得写，你告诉自己「先想好再写」。想了两个小时，什么也没写。",
    },
    {
      checkpointName: "完成50%",
      doScenario: "一半完成了！最难的瓶颈期已经过去，剩下的只是收尾。",
      giveupScenario: "写到一半觉得写得不好，删掉重来。删了三次，还是从零开始。",
    },
    {
      checkpointName: "提交作业",
      doScenario: "点击提交！作业完成了，心情舒畅。今晚可以安心睡觉了。",
      giveupScenario: "差一点就完成了，但你决定「明天再润色」。DDL就在明天。",
    },
  ],
};
