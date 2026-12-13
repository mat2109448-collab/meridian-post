window.post = {
  name: 'Meridian Post',
  sections: {my:'Malaysia',life:'Lifestyle',biz:'Business',arts:'Entertainment'},
  // Shared preview copy. Replace a reference in an individual article to fill that field.
  placeholder: {
    leadTitle: 'Xxxxx xxxxxx xxxx xxxxxxx xxx xxxxx xxxxxx',
    title: 'Xxxxx xxxxxxx xxxx xxxxxx xxxxx',
    leadSummary: 'Xxxxx xxxxxxx xxxx xxxxxx xx xxxxxxxx xxxx xxxxxx. Xxxx xxxxxx xxx xxxxxxx xxxxx xx xxxxxx.',
    summary: 'Xxxxx xxxxxxx xxxx xxxxxx xx xxxxxxxx xxxx xxxxxx xxxxx.',
    author: 'Xxxxx Xxxxxx',
    date: 'XX Xxx XXXX',
    heading: 'Xxxxx xxxxxx xxxxx',
    paragraph: 'Xxxxx xxxxxxx xxxx xxxxxx xxx xxxxx xxxxxxxx xx xxxxx. Xxxx xxxxxx xxxxx xxx xxxxxxx xxxxxx xx xxxx xxxxxxx. Xxxxxx xxxx xxxxxxxx xxx xxxxx xxxxxx.',
    caption: 'Xxxxx xxxxxx xxx xxxxxxx xxxx xxxxx.',
    credit: 'Xxxxx Xxxxxx',
    source: 'Xxxxxx Xxxxx'
  },
  poll: {
    question: 'How do you prefer to follow a news story?',
    choices: ['Read the article', 'Watch a video', 'Explore photos']
  },
  quiz: [
    {q:'Which section features this story?',choices:['Business','Top story','Lifestyle'],correct:1,why:'The homepage labels the lead article “Top story”.'},
    {q:'Which type of media appears just below the introduction?',choices:['A video','A map','A chart'],correct:0,why:'The field report slot contains a short video placeholder.'},
    {q:'How many news sections are listed alongside Home?',choices:['Two','Three','Four'],correct:2,why:'The navigation lists four sections.'}
  ],
  stories: {}
};
