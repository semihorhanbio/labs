# Asıl mesele ajan değil: Gerçek bir yapay zeka ajan harness sistemi için gereken dokuz bileşen

İlk yapay zeka ajan demosu genellikle bir şirket tarafından sunulan yapay zeka API'ye istek ve basit bir promptdan ibarettir. Model yanıt verir; proje de artık bir ajana sahipmiş gibi görünür.

Sonra ajanın bir araç kullanması gerekir. Ardından bir kullanıcıyı hatırlaması, e-posta göndermeden önce durması, zaman aşımından sonra toparlanması ya da yapılan bir değişikliğin dünkü işleyişi bozmadığını kanıtlaması beklenir. İşte o noktada modelin sistemin yalnızca bir parçası olduğu anlaşılır. Asıl proble ajanı çevreleyen altyapı oluşturmak ve kullanışlı ve güvenle işletilebilir hâle getirmektir.

Bu yazıda, basit bir sohbet botundan evals'lara uzanan bu yapıyı ele alacağız. Kod örnekleriyle her bileşenin genel şeklini gösterip; gerçek projelerde güvenilirlik, erişim denetimi, gözlemlenebilirlik ve dağıtım için neler gerekli olduğunu tartışacağız.

Bu yazının tüm kodlarını [agent-harness-demo reposunda](https://github.com/semihorhanbio/labs/tree/main/substack-articles/agent-harness-demo) bulabilirsiniz.

## 1. Model basit bir prompt yazarak başlayın

Bir sohbet botu, mesaj listesi ve her turda yapılan tek bir model çağrısıyla kurulabilir:

```python
model = get_model()
history = [{"role": "system", "content": "Sen yardımcı bir assistansın."}]

for question in questions:
    history.append({"role": "user", "content": question})
    answer = model.invoke(history).content
    history.append({"role": "assistant", "content": answer})
```

Yukarıdaki kod, işe yarar bir başlangıç noktasıdır. Konuşma geçmişi, sistem promptu ve model adaptörü vardır. Model seçimini `get_model()` arkasında tutmak, sağlayıcıyı ya da testlerde kullanılacak sahte modeli tek bir yerden yapılandırma olanağı da verir.
Proje gerçekten kullanıcı önüne çıktığında model arayüzü; model adını, sağlayıcıyı, zaman aşımını, yeniden deneme politikasını ve desteklenen üretim ayarlarını açıkça belirtmelidir.

## 2. Araçların çalıştırılmasını açıkça yönetin

Modeller eylem önerebilir; bu eylemlerin yapılıp yapılmayacağına ve nasıl yapılacağına kod karar vermelidir. Aşağıdaki calculator aracı kullanan model buna örnek olarak gösterilebilir.

```python
model = get_model().bind_tools([calculator])
messages = [HumanMessage("24 * 3 + 5 işleminin sonucu kaçtır")]

reply = model.invoke(messages)             # model calculator aracını kullanır
call = reply.tool_calls[0]
result = calculator.invoke(call["args"])  # model cagrısı yap
messages += [reply, ToolMessage(result, tool_call_id=call["id"])]
final = model.invoke(messages)             # model sonucu kullanır
```

Buradaki temel tasarım kararı şudur: Model bir araç çağrısı önerir; keyfî kod çalıştırmaz. Model adı ve parametreleri belli bir çağrıyı alır, karşılık gelen uygulamayı çalıştırır ve sonucu konuşmaya geri ekler.

Gerçek bir uygulamada parametreleri şemaya göre doğrulayın, kullanıcı izinlerini, zaman ve kaynak sınırları koyun, hataları kontrollü biçimde döndürün. Yapay zeka modellerinin kullanacağı araçların sorumluluk alanı dar, insan denetiminde olmayan otonom kısımlar için verilecek yetkiler mümkün olan en düşük seviyede tutulmalıdır. Araç şeması tanımlı olsa bile modelin ürettiği parametreleri güvenilmeyen girdi sayın.

## 3. Ajan döngüsünü tek bir yerde yönetin

Çoğu uygulamada her uç noktanın “model ister, araç çalışır, model devam eder” döngüsünü baştan yazması gerekmez. Bu döngüyü bir ajan çalıştırıcısı üstlenebilir:

```python
agent = create_agent(
    get_model(),
    tools=[calculator, search_docs],
    system_prompt="Sana verilen araçları kullanarak soruları yanıtla.",
)

out = agent.invoke({"messages": [
    ("user", "Bir çalışanın yıllık izni kaç gündür?")
]})
```

Çalıştırıcı, model son yanıtını verene kadar model ve araç mesajlarını koordine eder. Böylece sınırların ve izleme araçlarının uygulanabileceği tek bir orkestrasyon noktası oluşur.

Üretim ortamındaki döngülerin açık sınırları olmalıdır: modelin en fazla yapabileceği istek ve araç çağrısı, ne kadar token kullanmalı, belirteç ya da maliyet bütçesi. Bir sınıra ulaşıldığında, araç hata verdiğinde veya model biçimi bozuk bir çağrı ürettiğinde ne yapılacağını belirleyin. Sorunsuz senaryoda doğru çalışan bir döngü bile araç sürekli hata verdiğinde ya da model durmadan yeni iş istediğinde beklenmedik ölçüde zaman ve para harcayabilir.

## 4. Ortak denetimler için ara katman yazılımı kullanın

Ara katman yazılımı, model veya araç çağrılarının çevresine ortak davranışlar ekler. Aşağıdaki örnek ajan isteği yapmadan önce ara katman yazılımlarını çağırır. Bu sayede yapay zeka ajanının bizim belirledğimiz sınırlar dahilinde kalması sağlanır.:

```python
@wrap_tool_call
def log_tools(request, handler):
    print("→ tool:", request.tool_call["name"], request.tool_call["args"])
    result = handler(request)
    print("← result:", result.content)
    return result

agent = create_agent(
    get_model(),
    tools=[calculator],
    middleware=[ModelCallLimitMiddleware(run_limit=5), log_tools],
)
```

Model ne yapmak istediğine karar verir; ara katman yazılımı ise uygulamanın kuralları tutarlı biçimde uygulamasını sağlar. Sınırlar ve günlük kaydının yanı sıra izleme, politika denetimleri, girdi ve çıktı filtreleme, standart hata yönetimi de bu katmanda sağlanabilir.

Örnek, anlaşılır olması için parametreleri ve sonuçları ekrana yazdırıyor. Üretimdeki bir loglama sistemi; istek ve iz kimliklerini içeren yapılandırılmış olaylar kullanmalı, hassas değerleri maskelemeli ve özel verileri sıradan günlüklere koymamalıdır. Ara katman yazılımını, işleyici hata verdiğinde, zaman aşımına uğradığında veya beklenmedik bir sonuç döndürdüğünde ne olduğuna göre de sınayın.

## 5. Sohbet durumunu kalıcı olarak saklayın

Sistem, ilgili durumu sağlamadıkça veya geri yüklemedikçe ajan önceki bir isteği hatırlamaz. Bir hafıza mekanizması, durumu önceki mesajlarla ilişkilendirebilir:

```python
agent = create_agent(
    get_model(), tools=[], checkpointer=InMemorySaver()
)

def ask(text, thread):
    cfg = {"configurable": {"thread_id": thread}}
    out = agent.invoke({"messages": [("user", text)]}, cfg)
    return len(out["messages"])
```

Aynı id üzerinden yapılan çağrılar aynı sohbeti sürdürür; farklı bir kimlik yeni bir sohbet başlatır. Bu basit bir şekilde konuşmayı veri tabanında saklamaktır. Sohbeti veri tabanına yazmak kişiyle ilgili hatırlanması gereken bilgileri kendiliğinden kalıcı uzun süreli belleğe dönüştürmez.

`InMemorySaver` kısa bir örnek için uygundur, ancak süreç sonlandığında tuttuğu durum da silinir. Gerçek kullanıcıların kullandığı bir uygulamada kalıcı bir arka uç, saklama ve silme politikası, kullanıcı tipine göre erişim denetimleri gerekir. Aynı sohnet içinde, uzayan geçmişleri ve hassas içeriği nasıl ele alacağınızı düşünün. Her çağrıda sınırsız bir döküm göndermek yerine eski bağlamı bilinçli biçimde özetleyin veya gerektiğinde geri getirin.

## 6. Riskli eylemlerden önce insan onayı alın

Bazı eylemler bir kişi karar verene kadar beklemelidir. Onay örneği, e-posta göndermeden önce işlemi duraklatır ve açık bir kararla devam eder:

```python
agent = create_agent(
    get_model(),
    tools=[send_email],
    middleware=[HumanInTheLoopMiddleware(
        interrupt_on={"send_email": True}
    )],
    checkpointer=InMemorySaver(),
)

cfg = {"configurable": {"thread_id": "1"}}
out = agent.invoke({"messages": [("user", "email hr@createhq.example")]}, cfg)
action = out["__interrupt__"][0].value["action_requests"][0]
agent.invoke(Command(resume={"decisions": [{"type": "approve"}]}), cfg)
```

Onay adımı, bir eylemi önermekle gerçekleştirmek arasına sınır koyar. Mesaj gönderme, para harcama, kayıtları değiştirme veya hatalı bir çağrının ciddi sonuçlar doğurabileceği başka işler için kullanışlıdır.

Gerçek bir sistemde incelemeyi yapan kişiye karar vermesi için yeterli bağlamı gösterin: eylemin ne olduğunu, tam parametrelerini, isteği yapan kullanıcıyı ve konuşmanın ilgili kısmını. Duraklatılmış çalıştırmayı kalıcı olarak saklayın; böylece sistem ile kullanıcı arasında bir kopma olsa bile sohbet sonrasında sürdürülebilsin. İncelemeyi yapan kişinin kimliğini doğrulayın, kararı ve zamanı kaydedin, onayın ne zaman sona ereceğini ve ret durumunda ne olacağını belirleyin.

## 7. İşe yaradığı yerde uzman ajanlara görev verin

Bir ana ajan, daha dar tanımda görev yapan bir uzman ajanı araç gibi çağırabilir. Aşağıdaki örnekte belge ajanı şirket kaynaklarında arama yapıp son yanıtını döndürür:

```python
docs_agent = create_agent(
    get_model(),
    tools=[search_docs],
    system_prompt="Dökümanları kullanarak cevap ver. Kaynağı belirt.",
)

@tool
def ask_docs_agent(question: str) -> str:
    """Ask the docs specialist about company policy."""
    out = docs_agent.invoke({"messages": [("user", question)]})
    return out["messages"][-1].content

boss = create_agent(get_model(), tools=[ask_docs_agent])
```

Bu yaklaşım, uzmana odaklı bir istem ve araç kümesi verirken ana ajanın daha yalın bir arayüz kullanmasını sağlar. Böylece istem kalabalığı azalabilir ve sorumlulukları anlamak kolaylaşabilir.

Görev devri ek bir model çağrısı, gecikme ve maliyet de getirir. Tüm çağrı ağacı için bütçe belirleyin, iç içe ve sonsuz görev devrini önleyin, uzmana yalnızca ihtiyaç duyduğu bağlamı aktarın. Kaynak gösterme ve son iddialardan hangi ajanın sorumlu olduğunu netleştirin. Uzmanlara da ana ajanla aynı izin ve günlükleme kurallarını uygulayın; bir araca sarılmış olmak tek başına güvenlik sınırı oluşturmaz.

## 8. Harici araçları MCP üzerinden bağlayın

Model Context Protocol (MCP), bir sisteme başka bir programın sunduğu araçları keşfetme olanağı verir. Örnekte yerel bir dizin sunucusuna bağlanıp çalışma arkadaşlarını bulmaya yarayan bir araç keşfediliyor:

```python
client = MultiServerMCPClient({
    "directory": {
        "transport": "stdio",
        "command": sys.executable,
        "args": ["servers/directory_server.py"],
    },
})

tools = await client.get_tools()
find = next(t for t in tools if t.name == "find_colleague")
result = await find.ainvoke({"name": "Semih"})
```

Araç keşfi, entegrasyonun ajan kodundan bağımsız yönetilebilmesini sağlar. Bununla birlikte sistem, araçları tanımlayan ve veri döndüren başka bir sürece ya da hizmete güvenmiş olur.

Üretimde sunucunun kimliğini ve yapılandırmasını açıkça belirtin, uzak sunucuların kimliğini doğrulayın, hangi ajanların keşfedilen hangi araçlara erişebileceğini kısıtlayın, girdi ve çıktıları doğrulayın. Zaman aşımı belirleyin, erişilebilirliği izleyin ve dönen metni güvenilmeyen içerik olarak ele alın. Kimlik bilgilerini isteklerden ve loglardan uzak tutun. Yeni eklenen bir yeteneğin hassas iş akışlarına sessizce erişmesini önlemek için araç sunucusundaki değişiklikleri sabitleyin veya inceleyin.

## 9. Davranışı sürekli değerlendirin

Bir ajan demoda etkileyici görünüp sık sorulan sorularda yine de başarısız olabilir. Küçük bir test soru kümesi, tekrarlanabilir bir başlangıç noktası sağlar:

```python
questions = [
    ("Yıllık izin kaç gün?", "24 gün"),
    ("24 * 3 + 5 işleminin sonucu nedir?", "77"),
]

for question, expected in questions:
    runs = [agent.invoke({"messages": [("user", question)]})
            for _ in range(3)]
    passed = all(expected in r["messages"][-1].content for r in runs)
    print("PASS" if passed else "FAIL", question)
```

Bir senaryoyu tekrarlamak önemlidir; çünkü model davranışı değişkenlik gösterebilir. Yine de birkaç yanıtı birebir kontrol etmek ancak hızlı bir ön sınamadır. Yanlış araç çağrısını, uydurma bir kaynak gösterimini, izinlerin aşılmasını ya da teknik olarak doğru olsa da kullanışsız bir yanıtı gözden kaçırabilir.

Değerlendirme kümesini gerçek hata örnekleriyle büyütün ve hem son yanıtları hem de eylemleri kapsayın: seçilen araç, parametreler, kaynak gösterme, onay davranışı ve hata yönetimi. İstem, model ve araç değişiklikleri boyunca sonuçları izleyin. Değerlendirme verilerinin güvenli biçimde kullanılabildiğinden emin olun; model tabanlı değerlendirmelerin yanında sıradan araç mantığı için belirlenimci birim testleri de çalıştırın.

## Ürünün kendisi sistemin bütünüdür

Bu dokuz örnek; modele erişim, araçlar, orkestrasyon, ara katman yazılımı, durum, onaylar, görev devri, entegrasyonlar ve değerlendirme için kullanışlı bir yol haritası sunuyor. Başlangıçta bunların hiçbiri karmaşık olmak zorunda değil; ancak sistem büyüdükçe her bileşenin yeri bilinçli biçimde belirlenmeli.

Bir ajana kullanıcı önüne çıkmaya hazır demeden önce şu sorulara yanıt verin: Yapacağı işin sınırları belli mi? Araç erişimi gereken en düşük yetkiyle mi sağlanıyor? Durum kalıcı ve yalıtılmış mı? Önemli sonuçlar doğurabilecek eylemler için inceleme yolu var mı? İzler işe yarıyor mu? Kullanıcıların güvendiği davranışlar sınanıyor mu? Model dili ve seçenekleri üretir. Kullanıcıların bu seçeneklere güvenebilmesi için kuralları, belleği ve kanıtı sağlayan ajanın çevresindeki sistemin iyi bir şekilde tasarlanması gerekir.
