import nodemailer from "nodemailer";

const mailSend = async (email, subject, text) => {
    try {
      let transport = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: "dania.tabesh@gmail.com",
          pass: "xxxxxxxxxxx"
        }
     });
     const mailOptions = {
      from: 'dania.tabesh@gmail.com', // Sender address
      to: email, // List of recipients
      subject: subject, // Subject line
      text: text, // Plain text body
    };
    transport.sendMail(mailOptions, function(err, info) {
      if (err) {
        //console.log(err)
      } else {
        //console.log(info);
      }
  });
    } catch (error) {
        console.log(error, "email not sent");
    }
};

export default mailSend;


/*
const mailSend = async (email, subject, text) => {
  try {
      let transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            type: 'OAuth2',
            user: "mohamad.abdallah454@gmail.com",
            pass: "xxxxxxxxxxxx",
            clientId: "390989591773-379s5ktlvomtckeu1rrrn8kn50mtvain.apps.googleusercontent.com",
            clientSecret: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
            refreshToken: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
          }
        });
        
        let mailOptions = {
          from: 'mohamad.abdallah454@gmail.com',
          to: email,
          subject: subject,
          text: text
        };
        
        transporter.sendMail(mailOptions, function(err, data) {
          if(err) {
              console.log('Error Occurs: ');
              console.log(err);
          } else {
              console.log('Email sent successfully');
          }
      });
  } catch (error) {
      console.log(error, "email not sent");
  }
};
*/
